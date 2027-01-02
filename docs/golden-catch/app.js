// ============================================================================
// Golden Catch — Dual-Mode Slot Controller (Real Play & Free Play)
// - Real Play (?mode=real): strictly server-authoritative via parent same-origin
//   postMessage bridge -> Supabase RPC public.casino_golden_catch_spin().
// - Free Play (?mode=free): starts with $100,000.00 in memory ONLY and resets
//   back to $100,000.00 on every page refresh or re-open!
// ============================================================================

import {
  GAME_META,
  COINS_PER_LINE_OPTIONS,
  COIN_VALUE_OPTIONS,
  SPEED_MODES,
  SPEED_ORDER,
  PAYLINES,
  SYMBOLS,
  REGULAR_PAY_ORDER,
  BONUS_MODIFIERS,
  WIN_TIERS
} from './config.js';
import {
  resolveBaseSpin,
  rollBonusModifiers,
  resolveBonusSpin,
  getLevelMultiplier
} from './math-engine.js';
import { NovaSoundEngine } from './sound-engine.js';
import {
  SYMBOL_ASSETS,
  renderLogoSvg,
  renderSpinCenterGlyph,
  renderSymbolSvg,
  formatShortMoney,
  preloadAllAssets
} from './symbols.js';
import { getGcCopy, normalizeGcLang } from './i18n.js';

const sound = new NovaSoundEngine();
const URL_PARAMS = new URLSearchParams(window.location.search);
const PLAY_MODE = URL_PARAMS.get('mode') === 'free' ? 'free' : 'real';
const IS_FREE_PLAY = PLAY_MODE === 'free';
const IS_EMBEDDED = window.self !== window.top;
const SAME_ORIGIN = window.location.origin;
let rulesLang = normalizeGcLang(URL_PARAMS.get('lang') || document.documentElement.lang || 'en');
// Keep the game canvas, intro splash & HUD 100% English (Big Bass Splash style);
// localized Kurdish/Arabic/English instructions live strictly inside the Game Rules (i) modal!
const gcT = () => getGcCopy('en');
const gcRulesT = () => getGcCopy(rulesLang);

function applyLanguage(nextLang) {
  rulesLang = normalizeGcLang(nextLang);
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';

  // Ensure intro splash & main HUD stay crisp English at all times
  const t = getGcCopy('en');
  const setT = (sel, txt) => {
    const el = document.querySelector(sel);
    if (el) el.textContent = txt;
  };
  const setH = (sel, html) => {
    const el = document.querySelector(sel);
    if (el) el.innerHTML = html;
  };

  setT('#nc-free-mode-chip', t.freePlayChip);
  setT('#btn-nc-buy-bonus .nc-bb-top', t.buyFreeSpins);
  setT('#nc-status-text', state.spinning ? t.spinning : (state.inBonus ? t.freeSpinsLeft(state.bonus.spinsLeft) : t.placeYourBets));
  setT('#nc-bonus-mult-pill', t.lvlPill(state.bonus.activeLevel || 1, getLevelMultiplier(state.bonus.activeLevel || 1)));

  document.querySelectorAll('[data-nc-speed]').forEach((b) => {
    const lbl = b.querySelector('.nc-spd-lbl');
    if (!lbl) return;
    const s = b.dataset.ncSpeed;
    if (s === 'normal') lbl.textContent = t.speedNormal;
    else if (s === 'fast') lbl.textContent = t.speedFast;
    else if (s === 'super') lbl.textContent = t.speedSuper;
  });

  const telLabels = document.querySelectorAll('.nc-tel-lbl');
  if (telLabels[0]) telLabels[0].textContent = t.credit;
  if (telLabels[1]) telLabels[1].textContent = t.bet;

  setT('.nc-celeb-skip', t.tapToSkip);
  setH('.nc-intro-tagline', t.introTagline);
  setT('.nc-intro-check span:last-child', t.dontShowNext);

  setT('#nc-buy-modal .nc-confirm-badge', t.buyBonusBadge);
  setT('#nc-buy-modal h3', t.buyFreeSpins);
  setT('#nc-buy-modal .nc-confirm-desc', t.buyBonusDesc);
  setT('#btn-nc-buy-cancel', t.cancel);
  setT('#btn-nc-buy-confirm', t.buyNow);

  setT('#nc-settings-modal .nc-modal-head h2', t.settingsTitle);
  setT('#btn-nc-home span', t.backToCasino);
  setT('#btn-nc-open-history span', t.gameHistory);
  const cyanSecs = document.querySelectorAll('#nc-settings-modal .nc-section-cyan');
  if (cyanSecs[0]) cyanSecs[0].textContent = t.spinSpeed;
  if (cyanSecs[1]) cyanSecs[1].textContent = t.generalSettings;
  if (cyanSecs[2]) cyanSecs[2].textContent = t.betSettings;
  const setRows = document.querySelectorAll('#nc-settings-modal .nc-setting-row');
  if (setRows[0]) {
    setRows[0].querySelector('strong').textContent = t.batterySaver;
    setRows[0].querySelector('small').textContent = t.batterySaverSub;
  }
  if (setRows[1]) {
    setRows[1].querySelector('strong').textContent = t.sound;
    setRows[1].querySelector('small').textContent = t.soundSub;
  }
  if (setRows[2]) {
    setRows[2].querySelector('strong').textContent = t.spinBtnLock;
    setRows[2].querySelector('#nc-lock-sub').textContent = prefs.spinLocked ? t.spinBtnLockOn : t.spinBtnLockOff;
  }
  if (setRows[3]) {
    const volLbl = setRows[3].querySelector('strong');
    if (volLbl) volLbl.textContent = t.volume;
  }
  setT('#nc-settings-modal .nc-bet-label-center', t.totalBet);

  setT('#nc-bet-modal .nc-modal-head h2', t.bettingOn10);
  const betLbls = document.querySelectorAll('#nc-bet-modal .nc-bet-label-center');
  if (betLbls[0]) betLbls[0].textContent = t.coinsPerLine;
  if (betLbls[1]) betLbls[1].textContent = t.coinValue;
  if (betLbls[2]) betLbls[2].textContent = t.totalBet;
  setT('#btn-nc-bet-max', t.betMax);

  setT('#nc-info-modal .nc-modal-head h2', t.gameRules);
  setT('#nc-history-modal .nc-modal-head h2', t.gameHistory);

  setT('#nc-gate-overlay h3', t.gateTitle);
  setT('#nc-gate-overlay p', t.gateDesc);
  const gateLinks = document.querySelectorAll('#nc-gate-overlay a');
  if (gateLinks[0]) gateLinks[0].textContent = t.freePlayBtn;
  if (gateLinks[1]) gateLinks[1].textContent = t.goToCasinoBtn;

  if (!$('nc-info-modal')?.classList.contains('hidden')) renderInfoModal();
  if (!$('nc-history-modal')?.classList.contains('hidden')) renderHistoryModal();
}

const MOD_HTML = {
  more_fish: `<img src="${SYMBOL_ASSETS.fish_bass}" alt="Fish">`,
  start_lvl2: `<span class="ico-txt">2×</span>`,
  extra_spins: `<span class="ico-txt">+2</span>`,
  more_tools: `<img src="${SYMBOL_ASSETS.hook}" alt="Hook">`,
  more_wilds: `<img src="${SYMBOL_ASSETS.wild}" alt="Wild">`
};

// UI-only preferences (NEVER stores balance or spin outcomes!)
function loadPrefs() {
  const defaults = {
    cplIndex: 0,       // 1 coin per line
    cvIndex: 3,        // $0.10 => $1.00 default total bet
    speedMode: 'normal',
    hideIntro: false,
    soundOn: true,
    volume: 0.7,
    batterySaver: false,
    spinLocked: true
  };
  try {
    const raw = localStorage.getItem(GAME_META.prefsKey);
    if (!raw) return defaults;
    const p = JSON.parse(raw);
    const spd = SPEED_ORDER.includes(p.speedMode) ? p.speedMode : 'normal';
    return {
      ...defaults,
      ...p,
      speedMode: spd,
      cplIndex: Math.max(0, Math.min(COINS_PER_LINE_OPTIONS.length - 1, Number(p.cplIndex) || 0)),
      cvIndex: Math.max(0, Math.min(COIN_VALUE_OPTIONS.length - 1, Number(p.cvIndex) || 0))
    };
  } catch (_) {
    return defaults;
  }
}

const prefs = loadPrefs();
function savePrefs() {
  try {
    localStorage.setItem(GAME_META.prefsKey, JSON.stringify({
      cplIndex: prefs.cplIndex,
      cvIndex: prefs.cvIndex,
      speedMode: prefs.speedMode,
      hideIntro: Boolean(prefs.hideIntro),
      soundOn: Boolean(prefs.soundOn),
      volume: Number(prefs.volume),
      batterySaver: Boolean(prefs.batterySaver),
      spinLocked: Boolean(prefs.spinLocked)
    }));
  } catch (_) {}
}

// Live server-synced runtime state (source of truth = Supabase public.wallets)
const state = {
  ready: IS_FREE_PLAY,
  balanceIqd: IS_FREE_PLAY ? Math.round(GAME_META.freePlayStartingBalance * (GAME_META.defaultIqdPer100Usd / 100)) : 0,
  freeBalanceUsd: GAME_META.freePlayStartingBalance, // Always $100,000.00 on every load — NEVER persisted!
  iqdPer100Usd: GAME_META.defaultIqdPer100Usd,
  maxBetIqd: 500000,
  maxBonusBuyIqd: 50000000,
  spinning: false,
  fastStop: false,
  inBonus: false,
  skipCeleb: false,
  bonusSpinResolver: null,
  bonusReelSpinning: false,
  grid: null,
  lineCycleTimer: null,
  betToastTimer: null,
  errToastTimer: null,
  coinRaf: null,
  coinImg: null,
  pendingSpins: new Map(), // requestId -> { resolve, reject }
  historyRows: [],
  bonus: {
    activeMods: [],
    spinsLeft: 0,
    totalWin: 0,
    wildsCollected: 0,
    currentLevel: 1,
    activeMultiplier: 1,
    retriggerAwardedLevels: 1,
    bonusBet: 1.0,
    extraPerBatch: 10
  }
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const roundMoney = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
const getIqdPerUsd = () => Math.max(100, Number(state.iqdPer100Usd || GAME_META.defaultIqdPer100Usd) / 100.0);
const iqdToUsd = (iqd) => Math.max(0, Number(iqd || 0)) / getIqdPerUsd();
const usdToIqd = (usd) => Math.round(Math.max(0, Number(usd || 0)) * getIqdPerUsd());
const getBalanceUsd = () => (IS_FREE_PLAY ? roundMoney(state.freeBalanceUsd) : iqdToUsd(state.balanceIqd));
const fmtMoney = (n) => `${GAME_META.currencySymbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtIqd = (n) => `${Math.max(0, Math.round(Number(n || 0))).toLocaleString('en-US')} IQD`;
const getSpeed = () => SPEED_MODES[prefs.speedMode] || SPEED_MODES.normal;
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(20, Math.round(ms))));

function genRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `gc_${crypto.randomUUID()}`;
  }
  return `gc_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function getTotalBet() {
  const cpl = COINS_PER_LINE_OPTIONS[prefs.cplIndex] || 1;
  const cv = COIN_VALUE_OPTIONS[prefs.cvIndex] || 0.1;
  return roundMoney(GAME_META.numLines * cpl * cv);
}

function getBonusBuyCost() {
  return roundMoney(getTotalBet() * GAME_META.bonusBuyMultiplier);
}

function getWinTier(winAmount, totalBet) {
  if (!totalBet || totalBet <= 0) return null;
  const mult = winAmount / totalBet;
  for (const tier of WIN_TIERS) {
    if (mult >= tier.minMult) return tier;
  }
  return null;
}

// Initial neutral decorative idle grid (NOT a wager result!)
function makeIdleDecorativeGrid() {
  const pattern = [
    ['tackle', 'K', 'fish'],
    ['A', 'yacht', 'Q'],
    ['fish', 'rod', '10'],
    ['J', 'lure', 'A'],
    ['Q', 'fish', 'K']
  ];
  const fishMults = [2, 5, 10];
  let fi = 0;
  return pattern.map((col) =>
    col.map((sym) => ({
      symbol: sym,
      moneyMult: sym === 'fish' ? fishMults[fi++ % fishMults.length] : null
    }))
  );
}

// Flatten all valid total-bet combinations for smooth -/+ stepping
const BET_LADDER = (() => {
  const map = new Map();
  for (let i = 0; i < COINS_PER_LINE_OPTIONS.length; i++) {
    for (let j = 0; j < COIN_VALUE_OPTIONS.length; j++) {
      const total = roundMoney(GAME_META.numLines * COINS_PER_LINE_OPTIONS[i] * COIN_VALUE_OPTIONS[j]);
      if (!map.has(total)) map.set(total, { total, cplIndex: i, cvIndex: j });
    }
  }
  return [...map.values()].sort((a, b) => a.total - b.total);
})();

function stepTotalBet(dir) {
  if (state.spinning || state.inBonus) return;
  const cur = getTotalBet();
  let idx = BET_LADDER.findIndex((b) => b.total >= cur);
  if (idx < 0) idx = 0;
  const nextIdx = Math.max(0, Math.min(BET_LADDER.length - 1, idx + dir));
  const pick = BET_LADDER[nextIdx];
  prefs.cplIndex = pick.cplIndex;
  prefs.cvIndex = pick.cvIndex;
  savePrefs();
  sound.playBetTick(nextIdx / Math.max(1, BET_LADDER.length - 1));
  syncBetUi(true);
  renderGridCells(state.grid, { idle: true });
}

function showErrorToast(msg) {
  const el = $('nc-err-toast');
  if (!el) return;
  el.textContent = String(msg || 'Request failed.');
  el.classList.remove('hidden');
  clearTimeout(state.errToastTimer);
  state.errToastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
}

function syncSpeedUi() {
  document.querySelectorAll('[data-nc-speed]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.ncSpeed === prefs.speedMode);
  });
}

function syncBetUi(showToast = false) {
  const total = getTotalBet();
  const buyCost = getBonusBuyCost();
  const cpl = COINS_PER_LINE_OPTIONS[prefs.cplIndex];
  const cv = COIN_VALUE_OPTIONS[prefs.cvIndex];
  const balUsd = getBalanceUsd();

  $('nc-bet').textContent = fmtMoney(total);
  $('nc-credit').textContent = fmtMoney(balUsd);
  $('nc-credit').title = IS_FREE_PLAY ? 'Free Play Balance (resets to $100,000 on refresh)' : `${fmtIqd(state.balanceIqd)} ($100 = ${fmtIqd(state.iqdPer100Usd)})`;
  $('nc-set-bet-val').textContent = fmtMoney(total);
  $('nc-cpl-val').textContent = String(cpl);
  $('nc-cv-val').textContent = fmtMoney(cv);
  $('nc-tb-val').textContent = fmtMoney(total);
  $('nc-bet-iqd-sub').textContent = IS_FREE_PLAY
    ? `Free Play • Buy Bonus: ${fmtMoney(buyCost)}`
    : `${fmtIqd(usdToIqd(total))} • Buy Bonus: ${fmtMoney(buyCost)}`;
  $('nc-bb-price').textContent = fmtMoney(buyCost);

  const buyBtn = $('btn-nc-buy-bonus');
  if (buyBtn) {
    buyBtn.classList.toggle('hidden', state.inBonus);
    buyBtn.disabled = state.spinning || state.inBonus;
  }

  if (showToast) {
    const toast = $('nc-bet-toast');
    toast.textContent = gcT().betToast(fmtMoney(total));
    toast.classList.remove('hidden');
    clearTimeout(state.betToastTimer);
    state.betToastTimer = setTimeout(() => toast.classList.add('hidden'), 1050);
  }
}

function setStatus(main, sub = '', isWin = false) {
  const el = $('nc-status-text');
  el.textContent = main;
  el.classList.toggle('is-win', isWin);
  $('nc-status-sub').textContent = sub;
}

// Strict same-origin postMessage helpers
function postToParent(type, payload = {}) {
  if (!IS_EMBEDDED) return;
  try {
    window.parent.postMessage({ type, ...payload }, SAME_ORIGIN);
  } catch (_) {}
}

function requestServerSpin(betUsd, buyBonus = false) {
  const requestId = genRequestId();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (state.pendingSpins.has(requestId)) {
        state.pendingSpins.delete(requestId);
        reject(new Error('Server timeout. Check Game History before retrying.'));
      }
    }, 25000);
    state.pendingSpins.set(requestId, {
      resolve: (data) => { clearTimeout(timer); resolve(data); },
      reject: (err) => { clearTimeout(timer); reject(err); }
    });
    postToParent('nc:spin', { requestId, betUsd, buyBonus });
  });
}

function bindParentBridge() {
  window.addEventListener('message', (event) => {
    if (event.origin !== SAME_ORIGIN) return;
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

    if (msg.type === 'nc:init') {
      state.ready = true;
      if (Number.isFinite(Number(msg.balanceIqd))) state.balanceIqd = Math.max(0, Math.round(Number(msg.balanceIqd)));
      if (Number.isFinite(Number(msg.iqdPer100Usd)) && Number(msg.iqdPer100Usd) >= 10000) {
        state.iqdPer100Usd = Math.round(Number(msg.iqdPer100Usd));
      }
      if (Number.isFinite(Number(msg.maxBetIqd))) state.maxBetIqd = Number(msg.maxBetIqd);
      if (Number.isFinite(Number(msg.maxBonusBuyIqd))) state.maxBonusBuyIqd = Number(msg.maxBonusBuyIqd);
      syncBetUi(false);
    } else if (msg.type === 'nc:balance') {
      if (Number.isFinite(Number(msg.balanceIqd)) && !state.spinning && !state.inBonus) {
        state.balanceIqd = Math.max(0, Math.round(Number(msg.balanceIqd)));
      }
      if (Number.isFinite(Number(msg.iqdPer100Usd)) && Number(msg.iqdPer100Usd) >= 10000) {
        state.iqdPer100Usd = Math.round(Number(msg.iqdPer100Usd));
      }
      syncBetUi(false);
    } else if (msg.type === 'nc:spin_result') {
      const pending = state.pendingSpins.get(msg.requestId);
      if (pending) {
        state.pendingSpins.delete(msg.requestId);
        pending.resolve(msg.data);
      }
    } else if (msg.type === 'nc:error') {
      const pending = msg.requestId ? state.pendingSpins.get(msg.requestId) : null;
      if (pending) {
        state.pendingSpins.delete(msg.requestId);
        pending.reject(new Error(msg.message || 'Server error'));
      } else if (msg.message) {
        showErrorToast(msg.message);
      }
    } else if (msg.type === 'nc:history_result') {
      state.historyRows = Array.isArray(msg.rows) ? msg.rows : [];
      renderHistoryModal();
    } else if (msg.type === 'nc:lang' && msg.lang) {
      applyLanguage(msg.lang);
    }
  });
}

function initScenery() {
  $('nc-header').innerHTML = renderLogoSvg();
  $('nc-intro-logo').innerHTML = renderLogoSvg();
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);
  $('nc-intro-spin-core').innerHTML = renderSpinCenterGlyph(false);

  const coinImg = new Image();
  coinImg.src = SYMBOL_ASSETS.coin;
  state.coinImg = coinImg;

  const wrap = $('nc-bubbles');
  for (let i = 0; i < 24; i++) {
    const b = document.createElement('div');
    b.className = 'nc-bubble';
    const sz = 3 + Math.random() * 10;
    b.style.width = `${sz}px`;
    b.style.height = `${sz}px`;
    b.style.left = `${Math.random() * 98}%`;
    b.style.animationDuration = `${6 + Math.random() * 8}s`;
    b.style.animationDelay = `-${Math.random() * 10}s`;
    wrap.appendChild(b);
  }

  const swimLayer = $('nc-swim-layer');
  const fishSprites = [SYMBOL_ASSETS.fish_minnow, SYMBOL_ASSETS.fish_reef, SYMBOL_ASSETS.fish_perch];
  for (let i = 0; i < 5; i++) {
    const f = document.createElement('img');
    f.className = `nc-swim-fish ${i % 2 === 1 ? 'is-left' : ''}`;
    f.src = fishSprites[i % fishSprites.length];
    f.alt = '';
    f.style.top = `${14 + i * 17}%`;
    f.style.width = `${26 + (i % 3) * 10}px`;
    f.style.animationDuration = `${13 + i * 3.4}s`;
    f.style.animationDelay = `-${i * 4.2}s`;
    swimLayer.appendChild(f);
  }

  const bDiv = $('nc-bubble-dividers');
  [1.5, 20.5, 40.2, 59.8, 79.5, 98.5].forEach((pct, colIdx) => {
    const col = document.createElement('div');
    col.className = 'nc-bcol';
    col.style.left = `${pct}%`;
    const count = colIdx === 0 || colIdx === 5 ? 9 : 13;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('div');
      dot.className = 'nc-bcol-dot';
      const sz = 2.5 + (i % 4) * 1.9;
      dot.style.width = `${sz}px`;
      dot.style.height = `${sz}px`;
      dot.style.bottom = `${(i / count) * 100}%`;
      dot.style.marginLeft = `${(Math.random() - 0.5) * 4}px`;
      dot.style.animationDuration = `${2.8 + Math.random() * 2.4}s`;
      dot.style.animationDelay = `-${Math.random() * 4.5}s`;
      col.appendChild(dot);
    }
    bDiv.appendChild(col);
  });

  const frame = $('nc-reel-frame');
  for (let c = 0; c < GAME_META.numReels; c++) {
    const col = document.createElement('div');
    col.className = 'nc-reel-col';
    col.dataset.reel = String(c);
    for (let r = 0; r < GAME_META.numRows; r++) {
      const cell = document.createElement('div');
      cell.className = 'nc-cell';
      cell.dataset.reel = String(c);
      cell.dataset.row = String(r);
      col.appendChild(cell);
    }
    frame.insertBefore(col, $('nc-bubble-dividers'));
  }

  const tickClock = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    $('nc-clock').textContent = `GOLDEN CATCH${IS_FREE_PLAY ? ' • FREE' : ''} • ${hh}:${mm}`;
  };
  tickClock();
  setInterval(tickClock, 15000);
}

function renderCellEl(cellEl, cellData, betForDisplay, inBonus = state.inBonus) {
  if (!cellEl || !cellData) return;
  cellEl.innerHTML = renderSymbolSvg(cellData.symbol, {
    moneyMult: cellData.moneyMult,
    currency: GAME_META.currencySymbol,
    totalBet: betForDisplay,
    inBonus
  });
}

function renderGridCells(grid, opts = {}) {
  if (!grid) return;
  const bet = state.inBonus ? state.bonus.bonusBet : getTotalBet();
  const winSet = opts.winPositions || new Set();
  const scatSet = opts.scatterPositions || new Set();
  const dimOthers = Boolean(opts.dimOthers);

  for (let c = 0; c < GAME_META.numReels; c++) {
    for (let r = 0; r < GAME_META.numRows; r++) {
      const el = document.querySelector(`.nc-cell[data-reel="${c}"][data-row="${r}"]`);
      if (!el) continue;
      renderCellEl(el, grid[c][r], bet, opts.inBonus != null ? opts.inBonus : state.inBonus);
      const key = `${c},${r}`;
      const isWin = winSet.has(key);
      const isScat = scatSet.has(key);
      el.classList.toggle('is-win', isWin);
      el.classList.toggle('is-scatter-hit', isScat);
      el.classList.toggle('is-dim', dimOthers && !isWin && !isScat);
    }
  }
}

function drawPayline(lineWin) {
  const svg = $('nc-payline-svg');
  if (!lineWin) { svg.innerHTML = ''; return; }
  const lineDef = PAYLINES.find((p) => p.id === lineWin.lineId);
  if (!lineDef) { svg.innerHTML = ''; return; }
  const pts = lineDef.rows.map((rowIdx, reelIdx) => `${50 + reelIdx * 100},${50 + rowIdx * 100}`).join(' ');
  svg.innerHTML = `
    <polyline points="${pts}" fill="none" stroke="rgba(15,23,42,0.85)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="${lineDef.color}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  `;
}

function clearWinHighlights() {
  clearInterval(state.lineCycleTimer);
  state.lineCycleTimer = null;
  $('nc-payline-svg').innerHTML = '';
  document.querySelectorAll('.nc-cell').forEach((el) => el.classList.remove('is-win', 'is-scatter-hit', 'is-dim'));
}

function startLineHighlightCycle(lineWins, totalWin) {
  if (!lineWins || !lineWins.length) return;
  let idx = 0;
  const showStep = () => {
    if (idx < lineWins.length) {
      const lw = lineWins[idx];
      const set = new Set((lw.positions || []).map((p) => `${p.reel},${p.row}`));
      renderGridCells(state.grid, { winPositions: set, dimOthers: true });
      drawPayline(lw);
      setStatus(`WIN ${fmtMoney(totalWin)}`, `LINE ${lw.lineId} PAYS ${fmtMoney(lw.payout)}`, true);
    } else {
      const all = new Set();
      lineWins.forEach((lw) => (lw.positions || []).forEach((p) => all.add(`${p.reel},${p.row}`)));
      renderGridCells(state.grid, { winPositions: all, dimOthers: true });
      drawPayline(null);
      setStatus(`WIN ${fmtMoney(totalWin)}`, `GAME PAYS ${fmtMoney(totalWin)}`, true);
    }
    idx = (idx + 1) % (lineWins.length + 1);
  };
  showStep();
  state.lineCycleTimer = setInterval(showStep, 1700);
}

// Visual blur spin symbols ONLY (final landed cells always come from Supabase!)
const BLUR_POOL = ['yacht', 'rod', 'lure', 'tackle', 'fish', 'A', 'K', 'Q', 'J', '10'];
const BLUR_FISH_MULTS = [2, 5, 10, 15, 20];

function startVisualSpinLoops(bet, inBonus, holdReelsSet = null) {
  const spd = getSpeed();
  const cols = [...document.querySelectorAll('.nc-reel-col')];
  const intervals = [];
  cols.forEach((col, c) => {
    col.classList.remove('is-anticipation');
    if (holdReelsSet && holdReelsSet.has(c)) {
      col.classList.remove('is-spinning');
      col.classList.add('is-nudge-hold');
      intervals[c] = null;
      return;
    }
    col.classList.remove('is-stopped', 'is-nudge-hold');
    col.classList.add('is-spinning');
    let tick = c;
    intervals[c] = setInterval(() => {
      tick++;
      for (let r = 0; r < GAME_META.numRows; r++) {
        const el = col.querySelector(`.nc-cell[data-row="${r}"]`);
        const sym = BLUR_POOL[(tick + r * 3 + c) % BLUR_POOL.length];
        const mult = sym === 'fish' ? BLUR_FISH_MULTS[(tick + r) % BLUR_FISH_MULTS.length] : null;
        renderCellEl(el, { symbol: sym, moneyMult: mult }, bet, inBonus);
      }
    }, spd.reelTick);
  });
  return { cols, intervals };
}

async function stopVisualSpinLoops(loops, finalGrid, opts = {}) {
  const bet = opts.bet || getTotalBet();
  const inBonus = Boolean(opts.inBonus);
  const holdReelsSet = opts.holdReelsSet || null;
  let scatterCountSoFar = Number(opts.initialScatterCount || 0);

  const initialTicks = opts.isNudge ? getSpeed().nudgeSpinTicks : getSpeed().spinTicks;
  for (let i = 0; i < initialTicks && !state.fastStop; i++) {
    await sleep(getSpeed().reelTick);
  }

  for (let c = 0; c < GAME_META.numReels; c++) {
    const col = loops.cols[c];
    if (holdReelsSet && holdReelsSet.has(c)) {
      continue;
    }

    // Highlight anticipation when 2 Scatters are already on the reels!
    const anticipate = !inBonus && scatterCountSoFar === 2 && !state.fastStop;
    if (anticipate) {
      col.classList.add('is-anticipation');
      await sleep(getSpeed().anticipationGap || 450);
    }

    if (loops.intervals[c]) clearInterval(loops.intervals[c]);
    col.classList.remove('is-spinning', 'is-anticipation');
    col.classList.add('is-stopped');

    let hasScatter = false;
    let hasWild = false;
    for (let r = 0; r < GAME_META.numRows; r++) {
      const cell = finalGrid[c][r];
      const el = col.querySelector(`.nc-cell[data-row="${r}"]`);
      renderCellEl(el, cell, bet, inBonus);
      if (cell.symbol === 'scatter') {
        hasScatter = true;
        el.classList.remove('is-land-pop');
        void el.offsetWidth;
        el.classList.add('is-land-pop', 'is-scatter-hit');
      } else if (cell.symbol === 'wild' && inBonus) {
        hasWild = true;
        el.classList.remove('is-land-pop');
        void el.offsetWidth;
        el.classList.add('is-land-pop');
      }
    }

    sound.playReelStop(c);
    if (hasScatter) { scatterCountSoFar++; sound.playScatter(scatterCountSoFar); }
    if (hasWild && inBonus) sound.playWildLand();

    if (!state.fastStop) {
      const liveSpd = getSpeed();
      await sleep(c === GAME_META.numReels - 1 ? liveSpd.stopGapLast : liveSpd.stopGap);
    } else {
      await sleep(22);
    }
  }
  loops.cols.forEach((col) => col.classList.remove('is-anticipation'));
}

async function animateScatterNudgeRespins(initialGrid, nudgeSteps, totalBet) {
  if (!Array.isArray(nudgeSteps) || !nudgeSteps.length) return initialGrid;
  let curGrid = initialGrid;

  for (const st of nudgeSteps) {
    const spd = getSpeed();
    const heldSet = new Set(st.heldReels || []);
    const label = st.totalSteps > 1
      ? (st.step === 1 ? 'CHANCE 1 OF 2 • RESPIN!' : 'FINAL CHANCE • RESPIN!')
      : '2 SCATTERS! RESPIN!';
    setStatus(label, 'SCATTERS NUDGE DOWN!');

    // Highlight the 2 held Scatters before nudging down
    const preScatSet = new Set();
    for (const mv of (st.movedScatters || [])) preScatSet.add(`${mv.reel},${mv.fromRow}`);
    renderGridCells(curGrid, { scatterPositions: preScatSet, dimOthers: true, inBonus: false });
    await sleep(spd.nudgePauseMs || 480);

    // Visually nudge the held reels DOWN by 1 row while locking them!
    sound.playReelStop(1);
    const cols = [...document.querySelectorAll('.nc-reel-col')];
    for (const c of heldSet) {
      const col = cols[c];
      if (!col) continue;
      col.classList.add('is-nudge-hold');
      for (let r = 0; r < GAME_META.numRows; r++) {
        const el = col.querySelector(`.nc-cell[data-row="${r}"]`);
        renderCellEl(el, st.grid[c][r], totalBet, false);
        el.classList.remove('is-dim', 'is-scatter-nudge', 'is-scatter-hit');
        void el.offsetWidth;
        el.classList.add('is-scatter-nudge');
        if (st.grid[c][r].symbol === 'scatter') el.classList.add('is-scatter-hit');
      }
    }

    // Auto re-spin ONLY the remaining non-held reels (keep held reels locked!)
    sound.playSpinStart();
    const loops = startVisualSpinLoops(totalBet, false, heldSet);
    await stopVisualSpinLoops(loops, st.grid, {
      bet: totalBet,
      inBonus: false,
      holdReelsSet: heldSet,
      initialScatterCount: 2,
      isNudge: true
    });

    curGrid = st.grid;
    cols.forEach((col) => col.classList.remove('is-nudge-hold', 'is-anticipation'));

    if (st.hitThirdScatter) {
      setStatus('BONUS TRIGGERED!', `${st.scatterPositions.length} SCATTERS!`);
      break;
    }
    if (st.step < st.totalSteps) {
      await sleep(Math.round((getSpeed().nudgePauseMs || 480) * 0.65));
    }
  }
  return curGrid;
}

async function animateReelSpin(finalGrid, opts = {}) {
  state.fastStop = false;
  const loops = startVisualSpinLoops(opts.bet || getTotalBet(), Boolean(opts.inBonus));
  await stopVisualSpinLoops(loops, finalGrid, opts);
}

async function rollupNumber(from, to, durationMs, onTick) {
  const start = performance.now();
  const safeDur = prefs.batterySaver ? Math.min(380, durationMs) : durationMs;
  let lastTickSound = 0;
  return new Promise((resolve) => {
    const step = (now) => {
      if (state.skipCeleb) { onTick(to, 1); resolve(); return; }
      const p = Math.min(1, (now - start) / Math.max(1, safeDur));
      const val = from + (to - from) * (1 - Math.pow(1 - p, 2));
      onTick(val, p);
      if (now - lastTickSound > 85) { sound.playRollupTick(p); lastTickSound = now; }
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

function launchCoinFountain(durationMs) {
  const canvas = $('nc-coin-canvas');
  canvas.classList.remove('hidden');
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(300, rect.width);
  canvas.height = Math.max(400, rect.height);
  const ctx = canvas.getContext('2d');
  const coins = [];
  const start = performance.now();

  const spawnCoin = () => ({
    x: canvas.width * 0.5 + (Math.random() - 0.5) * 90,
    y: canvas.height * 0.62,
    vx: (Math.random() - 0.5) * 9.5,
    vy: -9.5 - Math.random() * 8.5,
    r: 8 + Math.random() * 7,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25
  });

  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!state.skipCeleb && now - start < durationMs - 380 && coins.length < 70) {
      coins.push(spawnCoin(), spawnCoin());
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.vy += 0.34;
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vrot;
      if (c.y > canvas.height + 30) { coins.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      const sx = Math.max(0.24, Math.abs(Math.cos(c.rot * 2)));
      ctx.scale(sx, 1);
      if (state.coinImg && state.coinImg.complete && state.coinImg.naturalWidth > 0) {
        const sz = c.r * 2.4;
        ctx.drawImage(state.coinImg, -sz / 2, -sz / 2, sz, sz);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
      }
      ctx.restore();
    }
    if (!state.skipCeleb && (now - start < durationMs || coins.length > 0)) {
      state.coinRaf = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.classList.add('hidden');
    }
  };
  cancelAnimationFrame(state.coinRaf);
  state.coinRaf = requestAnimationFrame(frame);
}

async function showCelebration(tier, amount) {
  if (!tier || amount <= 0) return;
  const spd = getSpeed();
  const dur = Math.max(950, Math.round(tier.durationMs * spd.celebScale));
  state.skipCeleb = false;
  const overlay = $('nc-celebration');
  $('nc-celeb-title').textContent = tier.label;
  $('nc-celeb-amt').textContent = fmtMoney(0);
  overlay.classList.remove('hidden');
  sound.playBigWin(tier.id);
  launchCoinFountain(dur);
  await rollupNumber(0, amount, Math.max(600, dur - 240), (v) => {
    $('nc-celeb-amt').textContent = fmtMoney(v);
  });
  $('nc-celeb-amt').textContent = fmtMoney(amount);
  if (!state.skipCeleb) await sleep(Math.round(450 * spd.celebScale));
  state.skipCeleb = true;
  cancelAnimationFrame(state.coinRaf);
  $('nc-coin-canvas').classList.add('hidden');
  overlay.classList.add('hidden');
}

function showScrollModal(header, mainText, subText = gcT().tapAnywhere, extraHtml = '') {
  return new Promise((resolve) => {
    const modal = $('nc-scroll-modal');
    $('nc-scroll-hdr').textContent = header;
    $('nc-scroll-main').textContent = mainText;
    $('nc-scroll-sub').textContent = subText;
    $('nc-scroll-extra').innerHTML = extraHtml;
    modal.classList.remove('hidden');
    const close = () => {
      modal.removeEventListener('click', close);
      modal.classList.add('hidden');
      sound.playClick();
      resolve();
    };
    modal.addEventListener('click', close, { once: true });
  });
}

function renderModifierTray(activeIds = []) {
  const tray = $('nc-mod-tray');
  tray.classList.remove('hidden');
  tray.innerHTML = BONUS_MODIFIERS.map((m) => {
    const on = activeIds.includes(m.id);
    return `<div class="nc-mod-badge ${on ? 'is-active' : ''}" title="${esc(m.desc)}">
      ${MOD_HTML[m.id] || '<span class="ico-txt">★</span>'}
      <span>${esc(m.short)}</span>
    </div>`;
  }).join('');
}

function renderCollectorBar() {
  const bar = $('nc-collector-bar');
  bar.classList.remove('hidden');
  const w = Math.min(12, state.bonus.wildsCollected);
  const extra = state.bonus.extraPerBatch;
  const seg = (startIdx, multLabel, reached) => {
    let slots = '';
    for (let i = 0; i < 4; i++) {
      slots += `<div class="nc-wild-slot ${w > startIdx + i ? 'is-filled' : ''}"><img src="${SYMBOL_ASSETS.wild}" alt="" /></div>`;
    }
    return `<div class="nc-col-seg">${slots}</div>
      <div class="nc-col-milestone ${reached ? 'is-reached' : ''}">+${extra}<br>${multLabel}</div>`;
  };
  bar.innerHTML =
    seg(0, '2×', state.bonus.retriggerAwardedLevels >= 2) +
    seg(4, '3×', state.bonus.retriggerAwardedLevels >= 3) +
    seg(8, '10×', state.bonus.retriggerAwardedLevels >= 4);

  const pill = $('nc-bonus-mult-pill');
  pill.classList.remove('hidden');
  pill.textContent = `LVL ${state.bonus.currentLevel} • ×${state.bonus.activeMultiplier}`;
}

function spawnFlyTag(reelIdx, rowIdx, text) {
  const layer = $('nc-fly-layer');
  if (!layer) return;
  const tag = document.createElement('div');
  tag.className = 'nc-fly-tag';
  tag.textContent = text;
  tag.style.left = `${(reelIdx + 0.5) * 20}%`;
  tag.style.top = `${(rowIdx + 0.45) * 33.3}%`;
  layer.appendChild(tag);
  setTimeout(() => tag.remove(), 950);
}

function triggerBlastFlash() {
  const flash = $('nc-blast-flash');
  if (!flash) return;
  flash.classList.remove('hidden');
  flash.style.animation = 'none';
  void flash.offsetWidth;
  flash.style.animation = '';
  setTimeout(() => flash.classList.add('hidden'), 560);
}

async function flashModBanner(title, sub = '', withHook = false, targetReel = 2) {
  const spd = getSpeed();
  if (withHook) {
    const hook = $('nc-hook-line');
    hook.style.left = `${(targetReel + 0.5) * 20}%`;
    hook.classList.remove('hidden');
    hook.style.animation = 'none';
    void hook.offsetWidth;
    hook.style.animation = '';
    sound.playHookDrop();
    await sleep(spd.hookDropMs);
    hook.classList.add('hidden');
  }
  const pop = $('nc-mod-popup');
  pop.innerHTML = `<strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}`;
  pop.classList.remove('hidden');
  await sleep(spd.modBannerMs);
  pop.classList.add('hidden');
}

function mapServerError(errMsg) {
  const s = String(errMsg || '');
  if (s.includes('INSUFFICIENT_BALANCE')) return gcT().errInsufficient;
  if (s.includes('GAME_MAINTENANCE')) return 'Golden Catch is temporarily in maintenance.';
  if (s.includes('CASINO_MAINTENANCE')) return 'Casino is temporarily in maintenance.';
  if (s.includes('GAME_DISABLED')) return 'Golden Catch is currently unavailable.';
  if (s.includes('CASINO_HIDDEN')) return 'Casino is currently unavailable.';
  if (s.includes('AUTH_REQUIRED')) return 'Please sign in to use Real Play.';
  if (s.includes('BET_BELOW_MIN')) return 'Bet is below the minimum limit.';
  if (s.includes('BET_ABOVE_MAX')) return 'Bet exceeds the maximum limit.';
  if (s.includes('BONUS_BUY_ABOVE_MAX')) return 'Bonus Buy exceeds the maximum allowed limit.';
  return s || 'Spin failed. Please try again.';
}

// Local Free Play round builder (mirrors exact server RPC payload shape!)
function resolveFreePlayRound(betUsd, buyBonus = false) {
  const costUsd = roundMoney(buyBonus ? betUsd * GAME_META.bonusBuyMultiplier : betUsd);
  if (state.freeBalanceUsd < costUsd) {
    throw new Error('INSUFFICIENT_BALANCE');
  }
  const maxWinUsd = roundMoney(betUsd * GAME_META.maxWinMultiplier);
  const forceScatters = buyBonus ? (Math.random() < 0.02 ? 5 : (Math.random() < 0.12 ? 4 : 3)) : 0;
  const base = resolveBaseSpin(betUsd, { forceScatters });
  let totalWinUsd = Math.min(maxWinUsd, Number(base.totalWin || 0));
  let maxCapped = totalWinUsd >= maxWinUsd;
  const modRollsRaw = base.triggeredBonus ? rollBonusModifiers(0) : [];
  const activeMods = modRollsRaw.filter((r) => r.hooked && r.modifier).map((r) => r.modifier.id);
  const modRolls = modRollsRaw.map((r) => ({ hooked: Boolean(r.hooked), id: r.modifier ? r.modifier.id : null }));

  const hasStartL2 = activeMods.includes('start_lvl2');
  const hasExtraSp = activeMods.includes('extra_spins');
  const extraBatch = hasExtraSp ? 12 : 10;
  let lvl = hasStartL2 ? 2 : 1;
  let actMult = getLevelMultiplier(lvl);
  let wildsCol = lvl === 2 ? 4 : 0;
  let awardedLvls = lvl;
  let pendingRetrig = 0;
  const initSpins = base.triggeredBonus ? (base.baseSpins + (hasExtraSp ? 2 : 0)) : 0;
  let spinsLeft = initSpins;
  const bonusSteps = [];

  if (base.triggeredBonus) {
    let stepIdx = 0;
    while (spinsLeft > 0 && stepIdx < 120 && !maxCapped) {
      stepIdx++;
      spinsLeft--;
      const sp = resolveBonusSpin(betUsd, actMult, activeMods);
      if (sp.wilds.length > 0 && wildsCol < 12) {
        wildsCol = Math.min(12, wildsCol + sp.wilds.length);
        const targetLvls = 1 + Math.floor(wildsCol / 4);
        while (awardedLvls < targetLvls && awardedLvls < 4) {
          awardedLvls++;
          pendingRetrig++;
        }
      }
      const added = Math.min(maxWinUsd - totalWinUsd, sp.totalWin);
      totalWinUsd = roundMoney(totalWinUsd + added);
      if (totalWinUsd >= maxWinUsd) maxCapped = true;

      let retrigEv = null;
      if (spinsLeft === 0 && pendingRetrig > 0 && !maxCapped) {
        pendingRetrig--;
        lvl = Math.min(4, lvl + 1);
        actMult = getLevelMultiplier(lvl);
        spinsLeft = extraBatch;
        retrigEv = { nextLevel: lvl, nextMultiplier: actMult, extraSpins: extraBatch };
      }

      bonusSteps.push({
        step: stepIdx,
        spinsLeftAfter: spinsLeft,
        grid: sp.grid,
        lineWins: sp.lineWins,
        wilds: sp.wilds.map((w) => ({ reel: w.reel, row: w.row })),
        fish: sp.fish.map((f) => ({ reel: f.reel, row: f.row, moneyMult: f.cell.moneyMult })),
        collectEvents: sp.collectEvents,
        rescueEvent: sp.rescueEvent,
        stepWinUsd: added,
        runningTotalUsd: totalWinUsd,
        wildsCollected: wildsCol,
        awardedLevels: awardedLvls,
        retriggerEvent: retrigEv
      });
    }
  }

  const balAfterUsd = roundMoney(state.freeBalanceUsd - costUsd + totalWinUsd);
  const roundId = genRequestId();
  state.historyRows.unshift({
    id: roundId,
    cost_usd: costUsd,
    cost_iqd: 0,
    win_usd: totalWinUsd,
    is_bonus: base.triggeredBonus,
    is_bonus_buy: buyBonus,
    steps: bonusSteps.length,
    created_at: new Date().toISOString()
  });
  if (state.historyRows.length > 40) state.historyRows.length = 40;

  return {
    ok: true,
    round_id: roundId,
    bet_usd: betUsd,
    cost_usd: costUsd,
    total_win_usd: totalWinUsd,
    balance_after_usd: balAfterUsd,
    is_bonus: base.triggeredBonus,
    is_bonus_buy: buyBonus,
    initial_base_grid: base.initialGrid || base.grid,
    base_grid: base.grid,
    base_line_wins: base.lineWins,
    base_line_win_usd: base.totalWin,
    scatter_positions: base.scatterPositions.map((p) => ({ reel: p.reel, row: p.row })),
    base_rescue_event: base.rescueEvent,
    nudge_respin_steps: Array.isArray(base.nudgeSteps) ? base.nudgeSteps : [],
    modifiers: activeMods,
    modifier_rolls: modRolls,
    initial_spins: initSpins,
    extra_per_batch: extraBatch,
    start_level: hasStartL2 ? 2 : 1,
    bonus_steps: bonusSteps,
    max_win_capped: maxCapped
  };
}

// Execute Spin or 100× Bonus Buy (Real Play -> Supabase RPC | Free Play -> $100k local)
async function executeServerSpin(opts = {}) {
  if (!IS_FREE_PLAY && !IS_EMBEDDED) { $('nc-gate-overlay').classList.remove('hidden'); return; }
  if (state.spinning || state.inBonus) return;
  sound.unlock();

  const buyBonus = Boolean(opts.buyBonus);
  const totalBet = getTotalBet();
  const costUsd = buyBonus ? getBonusBuyCost() : totalBet;
  const costIqd = usdToIqd(costUsd);

  if (IS_FREE_PLAY) {
    if (state.freeBalanceUsd < costUsd) {
      showErrorToast(`Insufficient Free Play credits. Need ${fmtMoney(costUsd)}. Refresh to reset $100,000.`);
      setStatus('LOW CREDITS', 'Refresh to reset $100k');
      return;
    }
  } else if (state.balanceIqd < costIqd) {
    showErrorToast(`${gcT().errInsufficient} (${fmtMoney(costUsd)})`);
    setStatus('LOW BALANCE', `Need ${fmtMoney(costUsd)}`);
    return;
  }

  state.spinning = true;
  state.fastStop = false;
  clearWinHighlights();
  sound.playSpinStart();

  $('btn-nc-bet-dec').classList.add('is-hidden-spin');
  $('btn-nc-bet-inc').classList.add('is-hidden-spin');
  $('btn-nc-buy-bonus').disabled = true;
  $('btn-nc-spin').classList.add('is-spinning');
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(true);
  setStatus(buyBonus ? 'BUYING FREE SPINS…' : 'GOOD LUCK!', '');

  const loops = startVisualSpinLoops(totalBet, false);
  let res;
  try {
    res = IS_FREE_PLAY
      ? resolveFreePlayRound(totalBet, buyBonus)
      : await requestServerSpin(totalBet, buyBonus);
  } catch (err) {
    loops.intervals.forEach((iv) => clearInterval(iv));
    loops.cols.forEach((col) => { col.classList.remove('is-spinning'); col.classList.add('is-stopped'); });
    renderGridCells(state.grid, { inBonus: false });
    $('btn-nc-bet-dec').classList.remove('is-hidden-spin');
    $('btn-nc-bet-inc').classList.remove('is-hidden-spin');
    $('btn-nc-buy-bonus').disabled = false;
    $('btn-nc-spin').classList.remove('is-spinning');
    $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);
    state.spinning = false;
    const msg = mapServerError(err?.message);
    showErrorToast(msg);
    setStatus(gcT().placeYourBets, '');
    return;
  }

  if (!IS_FREE_PLAY && Number.isFinite(Number(res.iqd_per_100_usd)) && Number(res.iqd_per_100_usd) >= 10000) {
    state.iqdPer100Usd = Math.round(Number(res.iqd_per_100_usd));
  }

  // Hold visual balance at (final - totalWin) during animation, then roll up cleanly!
  const finalBalIqd = IS_FREE_PLAY ? 0 : Math.max(0, Math.round(Number(res.balance_after_iqd || 0)));
  const totalWinIqd = IS_FREE_PLAY ? 0 : Math.max(0, Math.round(Number(res.total_win_iqd || 0)));
  const preWinBalIqd = Math.max(0, finalBalIqd - totalWinIqd);
  const finalFreeUsd = IS_FREE_PLAY ? roundMoney(Number(res.balance_after_usd ?? state.freeBalanceUsd)) : 0;
  const preWinFreeUsd = IS_FREE_PLAY ? roundMoney(Math.max(0, finalFreeUsd - Number(res.total_win_usd || 0))) : 0;

  if (IS_FREE_PLAY) state.freeBalanceUsd = preWinFreeUsd;
  else state.balanceIqd = preWinBalIqd;
  syncBetUi(false);

  const baseGrid = res.base_grid || state.grid;
  const initialBaseGrid = (Array.isArray(res.nudge_respin_steps) && res.nudge_respin_steps.length && res.initial_base_grid)
    ? res.initial_base_grid
    : baseGrid;
  state.grid = baseGrid;
  await stopVisualSpinLoops(loops, initialBaseGrid, { bet: totalBet, inBonus: false });

  // Authentic Big Bass Splash 2-Scatter Hold & Nudge Re-spin animation!
  if (Array.isArray(res.nudge_respin_steps) && res.nudge_respin_steps.length) {
    await animateScatterNudgeRespins(initialBaseGrid, res.nudge_respin_steps, totalBet);
  }

  if (res.base_rescue_event?.type === 'hook_scatter') {
    await flashModBanner('HOOK BONUS!', '3RD BONUS SYMBOL PULLED IN!', true, Number(res.base_rescue_event.reel || 2));
  }

  const baseLineWin = Number(res.base_line_win_usd || 0);
  const baseLineWins = Array.isArray(res.base_line_wins) ? res.base_line_wins : [];
  if (baseLineWin > 0 && !res.is_bonus) {
    const tier = getWinTier(baseLineWin, totalBet);
    if (tier) {
      await showCelebration(tier, baseLineWin);
    } else {
      sound.playSmallWin();
      const startUsd = IS_FREE_PLAY ? preWinFreeUsd : iqdToUsd(preWinBalIqd);
      await rollupNumber(0, baseLineWin, getSpeed().rollupMs, (v) => {
        $('nc-credit').textContent = fmtMoney(startUsd + v);
        setStatus(`WIN ${fmtMoney(v)}`, '', true);
      });
    }
    if (IS_FREE_PLAY) state.freeBalanceUsd = finalFreeUsd;
    else state.balanceIqd = finalBalIqd;
    syncBetUi(false);
    startLineHighlightCycle(baseLineWins, baseLineWin);
  } else if (!res.is_bonus) {
    if (IS_FREE_PLAY) state.freeBalanceUsd = finalFreeUsd;
    else state.balanceIqd = finalBalIqd;
    syncBetUi(false);
    setStatus(gcT().placeYourBets, '');
  }

  if (res.is_bonus) {
    const scatSet = new Set((res.scatter_positions || []).map((p) => `${p.reel},${p.row}`));
    renderGridCells(baseGrid, { scatterPositions: scatSet, dimOthers: true, inBonus: false });
    await sleep(getSpeed().scatterWaitMs);
    await playServerBonusSequence(res, totalBet);
    if (IS_FREE_PLAY) state.freeBalanceUsd = finalFreeUsd;
    else state.balanceIqd = finalBalIqd;
    syncBetUi(false);
  }

  if (!IS_FREE_PLAY) {
    postToParent('nc:settled', { balanceIqd: finalBalIqd, roundId: res.round_id });
  }

  $('btn-nc-bet-dec').classList.remove('is-hidden-spin');
  $('btn-nc-bet-inc').classList.remove('is-hidden-spin');
  $('btn-nc-buy-bonus').disabled = false;
  $('btn-nc-spin').classList.remove('is-spinning');
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);
  state.spinning = false;
  state.fastStop = false;
}

async function waitForManualBonusSpinTap(remainingBeforeTap) {
  const spinBtn = $('btn-nc-spin');
  const spinCore = $('nc-spin-core');
  if (spinBtn) {
    spinBtn.classList.remove('is-spinning');
    spinBtn.classList.add('is-bonus-ready');
  }
  if (spinCore) spinCore.innerHTML = renderSpinCenterGlyph(false);
  setStatus(
    state.bonus.totalWin > 0 ? `WIN ${fmtMoney(state.bonus.totalWin)}` : `FREE SPINS (${remainingBeforeTap})`,
    `TAP SPIN • ${remainingBeforeTap} LEFT`,
    state.bonus.totalWin > 0
  );
  return new Promise((resolve) => {
    state.bonusSpinResolver = () => {
      state.bonusSpinResolver = null;
      if (spinBtn) spinBtn.classList.remove('is-bonus-ready');
      sound.unlock();
      sound.playSpinStart();
      resolve();
    };
  });
}

// Replay exact server-generated Free Spins steps using the active Speed Mode!
// Player manually taps SPIN for every Free Spin (no automatic spin advance).
async function playServerBonusSequence(res, bonusBet) {
  state.inBonus = true;
  state.bonusReelSpinning = false;
  clearWinHighlights();
  sound.setBonusMode(true);
  // Keep Spin button visible for manual Free Spins; lock bet steppers & Buy Bonus
  $('nc-spin-row').classList.remove('hidden');
  $('btn-nc-bet-dec').classList.add('is-hidden-spin');
  $('btn-nc-bet-inc').classList.add('is-hidden-spin');
  $('btn-nc-buy-bonus').classList.add('hidden');
  $('btn-nc-spin').classList.remove('is-spinning');
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);

  const activeMods = [];
  renderModifierTray(activeMods);
  setStatus('BONUS MODIFIERS!', 'Fishing for Free Spins upgrades…');
  await sleep(getSpeed().modRollPauseMs + 160);

  const rolls = Array.isArray(res.modifier_rolls) ? res.modifier_rolls : [];
  for (const r of rolls) {
    if (r.hooked && r.id) {
      const m = BONUS_MODIFIERS.find((x) => x.id === r.id);
      sound.playModifierCatch();
      activeMods.push(r.id);
      renderModifierTray(activeMods);
      await flashModBanner(`${m ? m.label : r.id}!`, m ? m.desc : '', true);
    } else {
      await sleep(getSpeed().modRollPauseMs);
    }
  }

  const startLvl = Number(res.start_level || 1);
  const initSpins = Number(res.initial_spins || 10);
  const extraPerBatch = Number(res.extra_per_batch || 10);
  const multFromLvl = (lvl) => (lvl <= 1 ? 1 : lvl === 2 ? 2 : lvl === 3 ? 3 : 10);

  state.bonus = {
    activeMods,
    spinsLeft: initSpins,
    totalWin: Number(res.base_line_win_usd || 0),
    wildsCollected: startLvl === 2 ? 4 : 0,
    currentLevel: startLvl,
    activeMultiplier: multFromLvl(startLvl),
    retriggerAwardedLevels: startLvl,
    bonusBet,
    extraPerBatch
  };

  const badgesHtml = activeMods.map((id) => {
    const m = BONUS_MODIFIERS.find((x) => x.id === id);
    return `<span style="display:inline-flex;align-items:center;gap:4px;background:#0c4a6e;color:#fde047;border:1px solid #fde047;padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:900;">${esc(m ? m.short : id)}</span>`;
  }).join('');

  await showScrollModal(gcT().congratulations, gcT().freeSpinsLabel(initSpins), gcT().tapAnywhere, badgesHtml);

  renderCollectorBar();
  const steps = Array.isArray(res.bonus_steps) ? res.bonus_steps : [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const shownSpinsLeft = Math.max(0, Number(step.spinsLeftAfter || 0));
    const remainingBeforeTap = step.retriggerEvent ? 1 : (shownSpinsLeft + 1);

    // Wait for player to manually tap SPIN for this Free Spin!
    await waitForManualBonusSpinTap(remainingBeforeTap);

    const spd = getSpeed(); // Live! Player can switch Normal/Fast/Super Fast mid-bonus!
    clearWinHighlights();
    state.bonusReelSpinning = true;
    state.fastStop = false;
    $('btn-nc-spin').classList.add('is-spinning');
    $('nc-spin-core').innerHTML = renderSpinCenterGlyph(true);
    setStatus(`WIN ${fmtMoney(state.bonus.totalWin)}`, `FREE SPINS LEFT ${shownSpinsLeft}`, true);

    state.grid = step.grid;
    await animateReelSpin(step.grid, { bet: bonusBet, inBonus: true });
    state.bonusReelSpinning = false;
    $('btn-nc-spin').classList.remove('is-spinning');
    $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);

    if (step.rescueEvent) {
      sound.playRescueBlast();
      if (step.rescueEvent.type !== 'hook_wild') triggerBlastFlash();
      await flashModBanner(step.rescueEvent.label || 'RESCUE FEATURE!', 'BONUS RESCUE FEATURE!', step.rescueEvent.type === 'hook_wild', Number(step.rescueEvent.reel || 2));
      renderGridCells(step.grid, { inBonus: true });
    }

    // Update Wild collector bar
    if (Number(step.wildsCollected) !== state.bonus.wildsCollected || Number(step.awardedLevels) !== state.bonus.retriggerAwardedLevels) {
      state.bonus.wildsCollected = Number(step.wildsCollected || state.bonus.wildsCollected);
      state.bonus.retriggerAwardedLevels = Number(step.awardedLevels || state.bonus.retriggerAwardedLevels);
      renderCollectorBar();
    }

    // Animate Fish Collection pulses & fly-up tags
    const collectEvents = Array.isArray(step.collectEvents) ? step.collectEvents : [];
    const fishList = Array.isArray(step.fish) ? step.fish : [];
    const wildList = Array.isArray(step.wilds) ? step.wilds : [];

    if (collectEvents.length > 0) {
      const both = new Set([
        ...fishList.map((f) => `${f.reel},${f.row}`),
        ...wildList.map((w) => `${w.reel},${w.row}`)
      ]);
      renderGridCells(step.grid, { winPositions: both, dimOthers: true, inBonus: true });

      const multTag = state.bonus.activeMultiplier > 1 ? ` ×${state.bonus.activeMultiplier}` : '';
      for (let i = 0; i < collectEvents.length; i++) {
        sound.playFishCollect(i * 2);
        fishList.forEach((f, idx) => {
          const cellEl = document.querySelector(`.nc-cell[data-reel="${f.reel}"][data-row="${f.row}"]`);
          if (cellEl) {
            cellEl.classList.remove('is-collect-pulse');
            void cellEl.offsetWidth;
            cellEl.classList.add('is-collect-pulse');
          }
          if (idx < 6) {
            const val = formatShortMoney(bonusBet * (Number(f.moneyMult) || 2) * state.bonus.activeMultiplier);
            spawnFlyTag(f.reel, f.row, `+${val}${multTag}`);
          }
        });
        await sleep(getSpeed().collectPulseMs);
      }
    }

    const stepWin = Number(step.stepWinUsd || 0);
    const prevTotal = state.bonus.totalWin;
    const nextTotal = Number(step.runningTotalUsd || prevTotal);
    state.bonus.totalWin = nextTotal;

    if (stepWin > 0) {
      const tier = getWinTier(stepWin, bonusBet);
      if (tier) {
        await showCelebration(tier, stepWin);
      } else {
        sound.playSmallWin();
        await rollupNumber(prevTotal, nextTotal, getSpeed().rollupMs, (v) => {
          setStatus(`WIN ${fmtMoney(v)}`, `FREE SPINS LEFT ${shownSpinsLeft}`, true);
        });
      }
      setStatus(`WIN ${fmtMoney(nextTotal)}`, `FREE SPINS LEFT ${shownSpinsLeft}`, true);
      if ((step.lineWins || []).length) await sleep(spd.bonusLinePause);
    } else {
      await sleep(spd.bonusEmptyPause);
    }

    if (step.retriggerEvent) {
      state.bonus.currentLevel = Number(step.retriggerEvent.nextLevel || Math.min(4, state.bonus.currentLevel + 1));
      state.bonus.activeMultiplier = Number(step.retriggerEvent.nextMultiplier || multFromLvl(state.bonus.currentLevel));
      sound.playRetrigger();
      renderCollectorBar();
      await showScrollModal(
        gcT().congratulations,
        gcT().extraSpinsAdded(Number(step.retriggerEvent.extraSpins || extraPerBatch), state.bonus.activeMultiplier),
        gcT().tapAnywhere
      );
    }
  }

  const finalWinUsd = Number(res.total_win_usd || state.bonus.totalWin);
  if (res.max_win_capped) {
    await showScrollModal(gcT().maxWinCapped, fmtMoney(finalWinUsd), gcT().tapAnywhere);
  }

  sound.playRetrigger();
  await showScrollModal(
    gcT().congratulations,
    gcT().youWon(fmtMoney(finalWinUsd)),
    gcT().tapAnywhere
  );

  state.inBonus = false;
  state.bonusReelSpinning = false;
  state.bonusSpinResolver = null;
  $('btn-nc-spin').classList.remove('is-bonus-ready', 'is-spinning');
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);
  sound.setBonusMode(false);
  $('nc-collector-bar').classList.add('hidden');
  $('nc-mod-tray').classList.add('hidden');
  $('nc-bonus-mult-pill').classList.add('hidden');
  $('nc-spin-row').classList.remove('hidden');
  $('btn-nc-bet-dec').classList.remove('is-hidden-spin');
  $('btn-nc-bet-inc').classList.remove('is-hidden-spin');
  $('btn-nc-buy-bonus').classList.remove('hidden');
  clearWinHighlights();
  setStatus(gcT().placeYourBets, '');
}

// 4-Column Visual Game Rules & Paytable (100% live scaled to current bet)
function renderInfoModal() {
  const totalBet = getTotalBet();
  const ptCards = REGULAR_PAY_ORDER.map((id) => {
    const def = SYMBOLS[id];
    const rows = [5, 4, 3, 2]
      .filter((k) => def.pays[k])
      .map((k) => `<div>${k} - <strong>${fmtMoney(totalBet * def.pays[k])}</strong></div>`)
      .join('');
    return `<div class="nc-pt-tile">
      <div class="nc-pt-art">${renderSymbolSvg(id, { paytable: true, totalBet })}</div>
      <div class="nc-pt-lines">${rows}</div>
    </div>`;
  }).join('');

  const paylineMini = PAYLINES.map((pl) => {
    let dots = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) dots += `<div class="nc-pl-dot ${pl.rows[c] === r ? 'is-on' : ''}"></div>`;
    }
    return `<div class="nc-pl-item">L${pl.id}<div class="nc-pl-grid">${dots}</div></div>`;
  }).join('');

  const rt = gcRulesT();
  const r = rt.rules;
  const isRtl = rt.dir === 'rtl';
  const langBar = `
    <div class="nc-rules-lang-bar" role="tablist" aria-label="Rules language">
      <button type="button" class="nc-rules-lang-btn ${rulesLang === 'en' ? 'is-active' : ''}" data-nc-rlang="en">EN</button>
      <button type="button" class="nc-rules-lang-btn ${rulesLang === 'kmr' ? 'is-active' : ''}" data-nc-rlang="kmr">بادینی</button>
      <button type="button" class="nc-rules-lang-btn ${rulesLang === 'ckb' ? 'is-active' : ''}" data-nc-rlang="ckb">سۆرانی</button>
      <button type="button" class="nc-rules-lang-btn ${rulesLang === 'ar' ? 'is-active' : ''}" data-nc-rlang="ar">عربي</button>
    </div>
  `;
  $('nc-info-body').innerHTML = `
    ${langBar}
    <div class="nc-rules-wrap ${isRtl ? 'is-rtl' : ''}">
      <p class="nc-rules-lead">${esc(r.overviewBody)}</p>
      <div class="nc-pt-grid-4">${ptCards}</div>

      <div class="nc-pt-special-row">
        <img class="nc-sym-img" src="${SYMBOL_ASSETS.wild}" alt="Captain Wild" />
        <p><strong>WILD</strong> — ${esc(r.collectorBody)}</p>
      </div>

      <div class="nc-pt-special-row">
        <img class="nc-sym-img" src="${SYMBOL_ASSETS.scatter}" alt="Bonus Scatter" />
        <p><strong>SCATTER</strong> — ${esc(r.freeSpinsBody)}</p>
      </div>

      ${r.nudgeTitle ? `<div class="nc-rules-h">${esc(r.nudgeTitle)}</div><p class="nc-rules-p">${esc(r.nudgeBody)}</p>` : ''}

      <div class="nc-rules-h">${esc(r.freeSpinsTitle)}</div>
      <p class="nc-rules-p">${esc(r.freeSpinsBody)}</p>

      <div class="nc-rules-h">${esc(r.collectorTitle)}</div>
      <p class="nc-rules-p">${esc(r.collectorBody)}</p>

      <div class="nc-rules-h">${esc(r.paytableTitle)}</div>
      <p class="nc-rules-p" style="text-align:center;">${IS_FREE_PLAY
        ? esc(r.freeNote)
        : `<strong>${fmtIqd(state.iqdPer100Usd)} = $100.00 USD</strong> ($1.00 = ${fmtIqd(Math.round(getIqdPerUsd()))})`}</p>

      <div class="nc-rules-h">${esc(r.paylinesTitle)}</div>
      <div class="nc-paylines-mini">${paylineMini}</div>
    </div>
  `;
  $('nc-info-body').querySelectorAll('[data-nc-rlang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playClick();
      rulesLang = normalizeGcLang(btn.dataset.ncRlang);
      renderInfoModal();
    });
  });
}

function renderHistoryModal() {
  const t = gcT();
  const body = $('nc-history-body');
  if (!state.historyRows.length) {
    body.innerHTML = `<p class="nc-rules-p" style="text-align:center;padding:24px 0;">${esc(t.noHistory)}</p>${IS_FREE_PLAY ? `<p class="nc-rules-p" style="text-align:center;opacity:.75;font-size:11px;">${esc(t.histFreeReset)}</p>` : ''}`;
    return;
  }
  body.innerHTML = state.historyRows.map((r) => {
    const dt = r.created_at ? new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    const winUsd = Number(r.win_usd || 0);
    const costUsd = Number(r.cost_usd || r.bet_usd || 0);
    const label = r.is_bonus_buy ? t.histBonusBuy : (r.is_bonus ? t.histBonus : t.histSpin);
    const costSub = IS_FREE_PLAY ? `${t.histBet} ${fmtMoney(costUsd)}` : `${t.histBet} ${fmtMoney(costUsd)} (${fmtIqd(r.cost_iqd)})`;
    return `<div class="nc-history-row">
      <div>
        <strong>${esc(label)}</strong> <small style="color:#94a3b8;">• ${esc(dt)}</small>
        <div style="font-size:10.5px;color:#cbd5e1;">${esc(costSub)}${r.is_bonus ? ` • ${Number(r.steps || 0)} FS` : ''}</div>
      </div>
      <span class="${winUsd > 0 ? 'is-win' : 'is-loss'} mono">${winUsd > 0 ? `+${fmtMoney(winUsd)}` : fmtMoney(0)}</span>
    </div>`;
  }).join('');
}

function setupDraggableSpin() {
  const btn = $('btn-nc-spin');
  let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

  btn.addEventListener('pointerdown', (e) => {
    if (prefs.spinLocked || state.inBonus) return;
    dragging = true; moved = false;
    const rect = btn.getBoundingClientRect();
    startX = e.clientX; startY = e.clientY;
    origLeft = rect.left; origTop = rect.top;
    btn.setPointerCapture?.(e.pointerId);
  });
  btn.addEventListener('pointermove', (e) => {
    if (!dragging || prefs.spinLocked) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.hypot(dx, dy) > 6) moved = true;
    btn.style.left = `${Math.max(8, Math.min(window.innerWidth - 86, origLeft + dx))}px`;
    btn.style.top = `${Math.max(8, Math.min(window.innerHeight - 86, origTop + dy))}px`;
  });
  btn.addEventListener('pointerup', () => {
    dragging = false;
    btn.dataset.justDragged = moved ? '1' : '0';
  });
}

function applyPrefsToUi() {
  document.body.classList.toggle('battery-saver', prefs.batterySaver);
  $('tog-nc-battery').classList.toggle('is-on', prefs.batterySaver);
  $('tog-nc-sound').classList.toggle('is-on', prefs.soundOn);
  $('rng-nc-volume').value = String(prefs.volume);
  $('tog-nc-spin-lock').classList.toggle('is-on', prefs.spinLocked);
  $('nc-lock-sub').textContent = prefs.spinLocked ? 'Locked in default position' : 'Unlocked — drag spin button anywhere';
  const btn = $('btn-nc-spin');
  btn.classList.toggle('is-unlocked', !prefs.spinLocked);
  if (prefs.spinLocked) { btn.style.left = ''; btn.style.top = ''; }
  sound.setEnabled(prefs.soundOn);
  sound.setVolume(prefs.volume);
  syncSpeedUi();
  syncBetUi(false);
}

function bindEvents() {
  $('chk-nc-hide-intro').checked = prefs.hideIntro;
  if (prefs.hideIntro) $('nc-intro').classList.add('hidden');
  $('btn-nc-intro-play').addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    prefs.hideIntro = $('chk-nc-hide-intro').checked;
    savePrefs();
    $('nc-intro').classList.add('hidden');
  });

  // Main spin + manual Free Spins trigger + fast-stop red square + bet steppers
  const handlePrimarySpinPress = () => {
    if (state.inBonus) {
      if (state.bonusSpinResolver) {
        state.bonusSpinResolver();
      } else if (state.bonusReelSpinning) {
        state.fastStop = true;
      }
      return;
    }
    if (state.spinning) { state.fastStop = true; return; }
    executeServerSpin({ buyBonus: false });
  };
  $('btn-nc-spin').addEventListener('click', () => {
    if ($('btn-nc-spin').dataset.justDragged === '1') {
      $('btn-nc-spin').dataset.justDragged = '0';
      return;
    }
    handlePrimarySpinPress();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && (state.inBonus || !state.spinning)) {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      handlePrimarySpinPress();
    }
  });
  $('btn-nc-bet-dec').addEventListener('click', () => stepTotalBet(-1));
  $('btn-nc-bet-inc').addEventListener('click', () => stepTotalBet(1));
  $('btn-nc-set-bet-dec').addEventListener('click', () => stepTotalBet(-1));
  $('btn-nc-set-bet-inc').addEventListener('click', () => stepTotalBet(1));

  // Buy Free Spins (100× Total Bet) Confirmation Flow
  $('btn-nc-buy-bonus').addEventListener('click', () => {
    if (state.spinning || state.inBonus) return;
    sound.unlock();
    sound.playClick();
    const costUsd = getBonusBuyCost();
    const costIqd = usdToIqd(costUsd);
    $('nc-buy-confirm-usd').textContent = fmtMoney(costUsd);
    $('nc-buy-confirm-iqd').textContent = IS_FREE_PLAY ? 'Free Play Credits' : fmtIqd(costIqd);
    $('nc-buy-modal').classList.remove('hidden');
  });
  $('btn-nc-buy-cancel').addEventListener('click', () => {
    sound.playClick();
    $('nc-buy-modal').classList.add('hidden');
  });
  $('btn-nc-buy-confirm').addEventListener('click', () => {
    $('nc-buy-modal').classList.add('hidden');
    executeServerSpin({ buyBonus: true });
  });

  // 3-Mode Spin Speed Buttons (Base Game + Free Spins!)
  document.querySelectorAll('[data-nc-speed]').forEach((b) => {
    b.addEventListener('click', () => {
      const next = b.dataset.ncSpeed;
      if (!SPEED_MODES[next]) return;
      prefs.speedMode = next;
      savePrefs();
      sound.playClick();
      syncSpeedUi();
    });
  });

  $('nc-celebration').addEventListener('click', () => { state.skipCeleb = true; });

  const openOnly = (id) => {
    ['nc-info-modal', 'nc-settings-modal', 'nc-bet-modal', 'nc-history-modal'].forEach((m) => {
      if (m !== id) $(m).classList.add('hidden');
    });
    $(id).classList.remove('hidden');
  };

  $('btn-nc-info').addEventListener('click', () => {
    sound.playClick();
    if (!$('nc-info-modal').classList.contains('hidden')) {
      $('nc-info-modal').classList.add('hidden'); sound.setDuck(false); return;
    }
    sound.setDuck(true);
    renderInfoModal();
    openOnly('nc-info-modal');
  });
  $('btn-nc-menu').addEventListener('click', () => {
    sound.playClick();
    if (!$('nc-settings-modal').classList.contains('hidden')) {
      $('nc-settings-modal').classList.add('hidden'); sound.setDuck(false); return;
    }
    sound.setDuck(true);
    openOnly('nc-settings-modal');
  });
  $('btn-nc-bet-menu').addEventListener('click', () => {
    if (state.spinning || state.inBonus) return;
    sound.playClick();
    if (!$('nc-bet-modal').classList.contains('hidden')) {
      $('nc-bet-modal').classList.add('hidden'); sound.setDuck(false); return;
    }
    sound.setDuck(true);
    openOnly('nc-bet-modal');
  });
  $('btn-nc-home').addEventListener('click', () => {
    sound.playClick();
    if (IS_EMBEDDED) postToParent('nc:close');
    else window.location.href = '../#/casino';
  });
  $('btn-nc-open-history').addEventListener('click', () => {
    sound.playClick();
    renderHistoryModal();
    openOnly('nc-history-modal');
    if (!IS_FREE_PLAY) postToParent('nc:history', { limit: 30 });
  });
  document.querySelectorAll('[data-nc-close]').forEach((b) => {
    b.addEventListener('click', () => {
      sound.playClick();
      $(b.dataset.ncClose).classList.add('hidden');
      sound.setDuck(false);
    });
  });

  // Bet Menu Controls
  $('btn-nc-cpl-dec').addEventListener('click', () => {
    prefs.cplIndex = Math.max(0, prefs.cplIndex - 1);
    savePrefs(); sound.playBetTick(0.3); syncBetUi(true); renderGridCells(state.grid);
  });
  $('btn-nc-cpl-inc').addEventListener('click', () => {
    prefs.cplIndex = Math.min(COINS_PER_LINE_OPTIONS.length - 1, prefs.cplIndex + 1);
    savePrefs(); sound.playBetTick(0.7); syncBetUi(true); renderGridCells(state.grid);
  });
  $('btn-nc-cv-dec').addEventListener('click', () => {
    prefs.cvIndex = Math.max(0, prefs.cvIndex - 1);
    savePrefs(); sound.playBetTick(0.3); syncBetUi(true); renderGridCells(state.grid);
  });
  $('btn-nc-cv-inc').addEventListener('click', () => {
    prefs.cvIndex = Math.min(COIN_VALUE_OPTIONS.length - 1, prefs.cvIndex + 1);
    savePrefs(); sound.playBetTick(0.7); syncBetUi(true); renderGridCells(state.grid);
  });
  $('btn-nc-tb-dec').addEventListener('click', () => stepTotalBet(-1));
  $('btn-nc-tb-inc').addEventListener('click', () => stepTotalBet(1));
  $('btn-nc-bet-max').addEventListener('click', () => {
    const maxUsd = IS_FREE_PLAY ? 250 : (state.maxBetIqd / getIqdPerUsd());
    const fit = [...BET_LADDER].reverse().find((b) => b.total <= maxUsd + 0.001) || BET_LADDER[BET_LADDER.length - 1];
    prefs.cplIndex = fit.cplIndex;
    prefs.cvIndex = fit.cvIndex;
    savePrefs(); sound.playBetTick(1); syncBetUi(true); renderGridCells(state.grid);
  });

  // Settings toggles
  $('tog-nc-battery').addEventListener('click', () => {
    prefs.batterySaver = !prefs.batterySaver;
    savePrefs(); sound.playClick(); applyPrefsToUi();
  });
  $('tog-nc-sound').addEventListener('click', () => {
    prefs.soundOn = !prefs.soundOn;
    savePrefs(); applyPrefsToUi();
  });
  $('rng-nc-volume').addEventListener('input', (e) => {
    prefs.volume = Number(e.target.value);
    savePrefs(); sound.setVolume(prefs.volume);
  });
  $('tog-nc-spin-lock').addEventListener('click', () => {
    prefs.spinLocked = !prefs.spinLocked;
    savePrefs(); sound.playClick(); applyPrefsToUi();
  });

  setupDraggableSpin();
}

async function boot() {
  applyLanguage(rulesLang);
  if (!IS_FREE_PLAY && !IS_EMBEDDED) {
    $('nc-loader').classList.add('hidden');
    $('nc-gate-overlay').classList.remove('hidden');
    return;
  }

  if (IS_FREE_PLAY) {
    // ALWAYS reset Free Play balance to $100,000.00 on every load / refresh!
    state.freeBalanceUsd = GAME_META.freePlayStartingBalance;
    $('nc-free-mode-chip')?.classList.remove('hidden');
  }

  if (IS_EMBEDDED) {
    // Keep game UI English; sync parent language strictly for the Game Rules (i) modal
    window.addEventListener('message', (event) => {
      if (event.origin !== SAME_ORIGIN) return;
      const msg = event.data;
      if (msg && msg.type === 'nc:lang' && msg.lang) applyLanguage(msg.lang);
    });
  }
  if (IS_EMBEDDED && !IS_FREE_PLAY) {
    bindParentBridge();
  }
  initScenery();
  state.grid = makeIdleDecorativeGrid();
  renderGridCells(state.grid, { inBonus: false });
  applyPrefsToUi();
  applyLanguage(rulesLang);
  bindEvents();

  const fill = $('nc-loader-fill');
  const loader = $('nc-loader');
  if (fill) fill.style.width = '38%';
  await preloadAllAssets();
  if (fill) fill.style.width = '86%';
  if (IS_EMBEDDED && !IS_FREE_PLAY) postToParent('nc:ready');
  await sleep(340);
  if (fill) fill.style.width = '100%';
  await sleep(220);

  if (!prefs.hideIntro) {
    $('nc-intro').classList.remove('hidden');
  }
  if (loader) {
    loader.classList.add('is-fading');
    setTimeout(() => loader.classList.add('hidden'), 360);
  }
}

boot();
