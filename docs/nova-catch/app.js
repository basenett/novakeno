// ============================================================================
// Nova Catch — Standalone Slot Game Prototype Controller
// Completely isolated TEST / DEMO build. Zero Supabase / real-money connections.
// ============================================================================

import {
  GAME_META,
  COINS_PER_LINE_OPTIONS,
  COIN_VALUE_OPTIONS,
  PAYLINES,
  SYMBOLS,
  REGULAR_PAY_ORDER,
  BONUS_MODIFIERS
} from './config.js';
import {
  roundMoney,
  createPlaceholderFishMult,
  resolveBaseSpin,
  rollBonusModifiers,
  resolveBonusSpin,
  getLevelMultiplier,
  rngInt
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

const sound = new NovaSoundEngine();

const MOD_HTML = {
  more_fish: `<img src="${SYMBOL_ASSETS.fish_bass}" alt="Fish">`,
  start_lvl2: `<span class="ico-txt">2×</span>`,
  extra_spins: `<span class="ico-txt">+2</span>`,
  more_tools: `<img src="${SYMBOL_ASSETS.hook}" alt="Hook">`,
  more_wilds: `<img src="${SYMBOL_ASSETS.wild}" alt="Wild">`
};

// Persistent isolated test state
function loadState() {
  const defaults = {
    balance: GAME_META.startingBalance,
    cplIndex: 1, // 2 coins per line
    cvIndex: 3,  // $0.10 coin value => $2.00 total bet
    hideIntro: false,
    soundOn: true,
    volume: 0.7,
    batterySaver: false,
    spinLocked: true,
    history: []
  };
  try {
    const raw = localStorage.getItem(GAME_META.storageKey);
    if (!raw) return defaults;
    const p = JSON.parse(raw);
    return {
      ...defaults,
      ...p,
      balance: Number.isFinite(Number(p.balance)) ? Math.max(0, Number(p.balance)) : defaults.balance,
      history: Array.isArray(p.history) ? p.history.slice(0, 60) : []
    };
  } catch (_) {
    return defaults;
  }
}

const prefs = loadState();
function savePrefs() {
  try {
    localStorage.setItem(GAME_META.storageKey, JSON.stringify({
      ...prefs,
      history: prefs.history.slice(0, 60)
    }));
  } catch (_) {}
}

// Runtime session state
const state = {
  spinning: false,
  fastStop: false,
  inBonus: false,
  skipCeleb: false,
  grid: null,
  lineCycleTimer: null,
  betToastTimer: null,
  coinRaf: null,
  coinImg: null,
  // Free Spins state
  bonus: {
    activeMods: [],
    spinsLeft: 0,
    totalWin: 0,
    wildsCollected: 0,
    currentLevel: 1,
    activeMultiplier: 1,
    pendingRetriggers: 0, // Each entry grants +10 (or +12 with +2 modifier) and bumps level!
    retriggerAwardedLevels: 1,
    bonusBet: 2.0,
    extraPerBatch: 10
  }
};

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, prefs.batterySaver ? Math.round(ms * 0.62) : ms));
const fmtMoney = (n) => `${GAME_META.currencySymbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function getTotalBet() {
  const cpl = COINS_PER_LINE_OPTIONS[prefs.cplIndex] || 1;
  const cv = COIN_VALUE_OPTIONS[prefs.cvIndex] || 0.1;
  return roundMoney(GAME_META.numLines * cpl * cv);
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

function syncBetUi(showToast = false) {
  const total = getTotalBet();
  const cpl = COINS_PER_LINE_OPTIONS[prefs.cplIndex];
  const cv = COIN_VALUE_OPTIONS[prefs.cvIndex];

  $('nc-bet').textContent = fmtMoney(total);
  $('nc-credit').textContent = fmtMoney(prefs.balance);
  $('nc-set-bet-val').textContent = fmtMoney(total);
  $('nc-cpl-val').textContent = String(cpl);
  $('nc-cv-val').textContent = fmtMoney(cv);
  $('nc-tb-val').textContent = fmtMoney(total);

  if (showToast) {
    const toast = $('nc-bet-toast');
    toast.textContent = `BET ${fmtMoney(total)}`;
    toast.classList.remove('hidden');
    clearTimeout(state.betToastTimer);
    state.betToastTimer = setTimeout(() => toast.classList.add('hidden'), 1100);
  }
}

function setStatus(main, sub = '', isWin = false) {
  const el = $('nc-status-text');
  el.textContent = main;
  el.classList.toggle('is-win', isWin);
  $('nc-status-sub').textContent = sub;
}

function initScenery() {
  $('nc-header').innerHTML = renderLogoSvg();
  $('nc-intro-logo').innerHTML = renderLogoSvg();
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);
  $('nc-intro-spin-core').innerHTML = renderSpinCenterGlyph(false);

  const coinImg = new Image();
  coinImg.src = SYMBOL_ASSETS.coin;
  state.coinImg = coinImg;

  // Ambient rising bubbles across underwater background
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

  // Subtle ambient swimming fish silhouettes drifting behind reels & reef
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

  // 6 shimmering vertical rising bubble-column reel separators (exact IMG_0872 match!)
  const bDiv = $('nc-bubble-dividers');
  const positions = [1.5, 20.5, 40.2, 59.8, 79.5, 98.5];
  positions.forEach((pct, colIdx) => {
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

  // Build 5 reel columns × 3 cells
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

  // Clock update matching IMG_0872 caption
  const tickClock = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    $('nc-clock').textContent = `NOVA CATCH • ${hh}:${mm}`;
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
  if (!lineWin) {
    svg.innerHTML = '';
    return;
  }
  const lineDef = PAYLINES.find((p) => p.id === lineWin.lineId);
  if (!lineDef) {
    svg.innerHTML = '';
    return;
  }
  const pts = lineDef.rows.map((rowIdx, reelIdx) => {
    const x = 50 + reelIdx * 100;
    const y = 50 + rowIdx * 100;
    return `${x},${y}`;
  }).join(' ');
  svg.innerHTML = `
    <polyline points="${pts}" fill="none" stroke="rgba(15,23,42,0.85)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="${lineDef.color}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  `;
}

function clearWinHighlights() {
  clearInterval(state.lineCycleTimer);
  state.lineCycleTimer = null;
  $('nc-payline-svg').innerHTML = '';
  document.querySelectorAll('.nc-cell').forEach((el) => {
    el.classList.remove('is-win', 'is-scatter-hit', 'is-dim');
  });
}

function startLineHighlightCycle(lineWins, totalWin, betSubText = '') {
  if (!lineWins || !lineWins.length) return;
  let idx = 0;
  const showStep = () => {
    if (idx < lineWins.length) {
      const lw = lineWins[idx];
      const set = new Set(lw.positions.map((p) => `${p.reel},${p.row}`));
      renderGridCells(state.grid, { winPositions: set, dimOthers: true });
      drawPayline(lw);
      setStatus(`WIN ${fmtMoney(totalWin)}`, `LINE ${lw.lineId} PAYS ${fmtMoney(lw.payout)}`, true);
    } else {
      const all = new Set();
      lineWins.forEach((lw) => lw.positions.forEach((p) => all.add(`${p.reel},${p.row}`)));
      renderGridCells(state.grid, { winPositions: all, dimOthers: true });
      drawPayline(null);
      setStatus(`WIN ${fmtMoney(totalWin)}`, betSubText || `GAME PAYS ${fmtMoney(totalWin)}`, true);
    }
    idx = (idx + 1) % (lineWins.length + 1);
  };
  showStep();
  state.lineCycleTimer = setInterval(showStep, 1750);
}

async function animateReelSpin(finalGrid, opts = {}) {
  const bet = opts.bet || getTotalBet();
  const inBonus = Boolean(opts.inBonus);
  const cols = [...document.querySelectorAll('.nc-reel-col')];
  const spinPool = ['yacht', 'rod', 'lure', 'tackle', 'fish', 'A', 'K', 'Q', 'J', '10'];
  const intervals = [];
  state.fastStop = false;

  cols.forEach((col, c) => {
    col.classList.remove('is-stopped');
    col.classList.add('is-spinning');
    const t = setInterval(() => {
      for (let r = 0; r < GAME_META.numRows; r++) {
        const el = col.querySelector(`.nc-cell[data-row="${r}"]`);
        const sym = spinPool[rngInt(0, spinPool.length - 1)];
        const mult = sym === 'fish' && inBonus ? createPlaceholderFishMult() : null;
        renderCellEl(el, { symbol: sym, moneyMult: mult }, bet, inBonus);
      }
    }, 68);
    intervals[c] = t;
  });

  // Initial spin cadence (skippable via red stop square)
  for (let i = 0; i < 6 && !state.fastStop; i++) {
    await sleep(82);
  }

  let scatterCountSoFar = 0;
  for (let c = 0; c < GAME_META.numReels; c++) {
    clearInterval(intervals[c]);
    const col = cols[c];
    col.classList.remove('is-spinning');
    col.classList.add('is-stopped');

    let hasScatter = false;
    let hasWild = false;
    for (let r = 0; r < GAME_META.numRows; r++) {
      const cell = finalGrid[c][r];
      const el = col.querySelector(`.nc-cell[data-row="${r}"]`);
      renderCellEl(el, cell, bet, inBonus);
      if (cell.symbol === 'scatter') hasScatter = true;
      if (cell.symbol === 'wild') hasWild = true;
    }

    sound.playReelStop(c);
    if (hasScatter) {
      scatterCountSoFar++;
      sound.playScatter(scatterCountSoFar);
    }
    if (hasWild && inBonus) {
      sound.playWildLand();
    }
    if (!state.fastStop) {
      await sleep(c === 4 ? 195 : 185);
    } else {
      await sleep(32);
    }
  }
}

async function rollupNumber(from, to, durationMs, onTick) {
  const start = performance.now();
  const safeDur = prefs.batterySaver ? Math.min(450, durationMs) : durationMs;
  let lastTickSound = 0;

  return new Promise((resolve) => {
    const step = (now) => {
      if (state.skipCeleb) {
        onTick(to, 1);
        resolve();
        return;
      }
      const p = Math.min(1, (now - start) / Math.max(1, safeDur));
      const val = from + (to - from) * (1 - Math.pow(1 - p, 2));
      onTick(val, p);
      if (now - lastTickSound > 85) {
        sound.playRollupTick(p);
        lastTickSound = now;
      }
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

// Coin fountain celebration canvas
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
    if (!state.skipCeleb && now - start < durationMs - 450 && coins.length < 75) {
      coins.push(spawnCoin(), spawnCoin());
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.vy += 0.34;
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vrot;
      if (c.y > canvas.height + 30) {
        coins.splice(i, 1);
        continue;
      }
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
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#b45309';
        ctx.stroke();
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
  state.skipCeleb = false;
  const overlay = $('nc-celebration');
  $('nc-celeb-title').textContent = tier.label;
  $('nc-celeb-amt').textContent = fmtMoney(0);
  overlay.classList.remove('hidden');
  sound.playBigWin(tier.id);
  launchCoinFountain(tier.durationMs);

  await rollupNumber(0, amount, tier.durationMs - 300, (v) => {
    $('nc-celeb-amt').textContent = fmtMoney(v);
  });
  $('nc-celeb-amt').textContent = fmtMoney(amount);
  if (!state.skipCeleb) await sleep(550);
  state.skipCeleb = true;
  cancelAnimationFrame(state.coinRaf);
  $('nc-coin-canvas').classList.add('hidden');
  overlay.classList.add('hidden');
}

function showScrollModal(header, mainText, subText = 'TAP ANYWHERE TO CONTINUE', extraHtml = '') {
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
    return `<div class="nc-mod-badge ${on ? 'is-active' : ''}" title="${m.desc}">
      ${MOD_HTML[m.id] || '<span class="ico-txt">★</span>'}
      <span>${m.short}</span>
    </div>`;
  }).join('');
}

function renderCollectorBar() {
  const bar = $('nc-collector-bar');
  bar.classList.remove('hidden');
  const w = Math.min(12, state.bonus.wildsCollected);
  const extra = state.bonus.extraPerBatch;

  const seg = (startIdx, multLabel, reached) => {
    const slots = [];
    for (let i = 0; i < 4; i++) {
      slots.push(`<div class="nc-wild-slot ${w > startIdx + i ? 'is-filled' : ''}"><img src="${SYMBOL_ASSETS.wild}" alt="" /></div>`);
    }
    return `<div class="nc-col-seg">${slots.join('')}</div>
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
  setTimeout(() => flash.classList.add('hidden'), 580);
}

async function flashModBanner(title, sub = '', withHook = false, targetReel = 2) {
  if (withHook) {
    const hook = $('nc-hook-line');
    hook.style.left = `${(targetReel + 0.5) * 20}%`;
    hook.classList.remove('hidden');
    hook.style.animation = 'none';
    void hook.offsetWidth;
    hook.style.animation = '';
    sound.playHookDrop();
    await sleep(460);
    hook.classList.add('hidden');
  }
  const pop = $('nc-mod-popup');
  pop.innerHTML = `<strong>${title}</strong>${sub ? `<small>${sub}</small>` : ''}`;
  pop.classList.remove('hidden');
  await sleep(980);
  pop.classList.add('hidden');
}

function recordHistory(entry) {
  prefs.history.unshift({
    ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    ...entry
  });
  if (prefs.history.length > 60) prefs.history.length = 60;
  savePrefs();
}

// Execute a standard Base Game Spin
async function executeBaseSpin(opts = {}) {
  if (state.spinning || state.inBonus) return;
  sound.unlock();
  const totalBet = getTotalBet();
  if (prefs.balance < totalBet) {
    setStatus('LOW TEST BALANCE', 'Reset test balance in Settings (≡)');
    return;
  }

  state.spinning = true;
  clearWinHighlights();
  sound.playSpinStart();

  // Deduct bet immediately before stopping (observed behavior)
  prefs.balance = roundMoney(prefs.balance - totalBet);
  savePrefs();
  syncBetUi(false);

  $('btn-nc-bet-dec').classList.add('is-hidden-spin');
  $('btn-nc-bet-inc').classList.add('is-hidden-spin');
  $('btn-nc-spin').classList.add('is-spinning');
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(true);
  setStatus('GOOD LUCK!', '');

  const result = resolveBaseSpin(totalBet, { forceScatters: opts.forceScatters || 0 });
  state.grid = result.grid;

  await animateReelSpin(result.grid, { bet: totalBet, inBonus: false });

  if (result.rescueEvent?.type === 'hook_scatter') {
    await flashModBanner('HOOK BONUS!', '3RD BONUS SYMBOL PULLED IN!', true, rngInt(1, 3));
  }

  if (result.totalWin > 0) {
    const startBal = prefs.balance;
    prefs.balance = roundMoney(prefs.balance + result.totalWin);
    savePrefs();

    if (result.winTier) {
      await showCelebration(result.winTier, result.totalWin);
      syncBetUi(false);
    } else {
      sound.playSmallWin();
      await rollupNumber(0, result.totalWin, 650, (v) => {
        $('nc-credit').textContent = fmtMoney(startBal + v);
        setStatus(`WIN ${fmtMoney(v)}`, '', true);
      });
      syncBetUi(false);
    }
    startLineHighlightCycle(result.lineWins, result.totalWin);
  } else {
    setStatus('PLACE YOUR BETS!', '');
  }

  // Record base spin
  recordHistory({
    mode: result.triggeredBonus ? 'BONUS TRIGGER' : 'BASE',
    bet: totalBet,
    win: result.totalWin,
    note: result.triggeredBonus ? `${result.scatterPositions.length}× BONUS` : (result.lineWins.length ? `${result.lineWins.length} line(s)` : '—')
  });

  if (result.triggeredBonus) {
    const scatSet = new Set(result.scatterPositions.map((p) => `${p.reel},${p.row}`));
    renderGridCells(result.grid, { scatterPositions: scatSet, dimOthers: true, inBonus: false });
    await sleep(620);
    await runFreeSpinsBonus(result, totalBet, Boolean(opts.forceScatters));
  }

  $('btn-nc-bet-dec').classList.remove('is-hidden-spin');
  $('btn-nc-bet-inc').classList.remove('is-hidden-spin');
  $('btn-nc-spin').classList.remove('is-spinning');
  $('nc-spin-core').innerHTML = renderSpinCenterGlyph(false);
  state.spinning = false;
  state.fastStop = false;
}

// Execute Pre-Bonus Hook Modifiers → Free Spins → Retriggers → Summary
async function runFreeSpinsBonus(triggerResult, bonusBet, isTestForced = false) {
  state.inBonus = true;
  clearWinHighlights();
  sound.setBonusMode(true);

  // Hide spin buttons during auto-playing Free Spins
  $('nc-spin-row').classList.add('hidden');

  // 1) Pre-Bonus Hook Modifier Mini-Game
  const activeMods = [];
  renderModifierTray(activeMods);
  setStatus('BONUS MODIFIERS!', 'Fishing for Free Spins upgrades…');
  await sleep(500);

  const rolls = rollBonusModifiers(isTestForced ? 2 : 0);
  for (const r of rolls) {
    if (r.hooked && r.modifier) {
      sound.playModifierCatch();
      activeMods.push(r.modifier.id);
      renderModifierTray(activeMods);
      await flashModBanner(`${r.modifier.label}!`, r.modifier.desc, true);
    } else {
      await sleep(260);
    }
  }

  // Compute initial Free Spins state from active modifiers
  const extraPerBatch = activeMods.includes('extra_spins') ? 12 : 10;
  const startLvl = activeMods.includes('start_lvl2') ? 2 : 1;
  const initSpins = triggerResult.baseSpins + (activeMods.includes('extra_spins') ? 2 : 0);

  state.bonus = {
    activeMods,
    spinsLeft: initSpins,
    totalWin: triggerResult.totalWin,
    wildsCollected: startLvl === 2 ? 4 : 0,
    currentLevel: startLvl,
    activeMultiplier: getLevelMultiplier(startLvl),
    pendingRetriggers: 0,
    retriggerAwardedLevels: startLvl,
    bonusBet,
    extraPerBatch
  };

  const badgesHtml = activeMods.map((id) => {
    const m = BONUS_MODIFIERS.find((x) => x.id === id);
    return `<span style="display:inline-flex;align-items:center;gap:4px;background:#0c4a6e;color:#fde047;border:1px solid #fde047;padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:900;">${m ? m.short : id}</span>`;
  }).join('');

  await showScrollModal('CONGRATULATIONS!', `${initSpins} FREE SPINS!`, 'TAP ANYWHERE TO START', badgesHtml);

  renderCollectorBar();
  const maxWinCap = roundMoney(bonusBet * GAME_META.maxWinMultiplier);

  // 2) Auto-playing Free Spins Loop
  while (state.bonus.spinsLeft > 0) {
    state.bonus.spinsLeft--;
    clearWinHighlights();
    setStatus(`WIN ${fmtMoney(state.bonus.totalWin)}`, `FREE SPINS LEFT ${state.bonus.spinsLeft}`, true);

    const spinRes = resolveBonusSpin(bonusBet, state.bonus.activeMultiplier, state.bonus.activeMods);
    state.grid = spinRes.grid;

    await animateReelSpin(spinRes.grid, { bet: bonusBet, inBonus: true });

    if (spinRes.rescueEvent) {
      sound.playRescueBlast();
      if (spinRes.rescueEvent.type !== 'hook_wild') triggerBlastFlash();
      await flashModBanner(spinRes.rescueEvent.label, 'BONUS RESCUE FEATURE!', spinRes.rescueEvent.type === 'hook_wild', rngInt(0, 4));
      renderGridCells(spinRes.grid, { inBonus: true });
    }

    // Collect Captain Wilds into 12-Wild progress bar
    if (spinRes.wilds.length > 0 && state.bonus.wildsCollected < 12) {
      state.bonus.wildsCollected = Math.min(12, state.bonus.wildsCollected + spinRes.wilds.length);
      renderCollectorBar();
      const targetLevels = 1 + Math.floor(state.bonus.wildsCollected / 4);
      while (state.bonus.retriggerAwardedLevels < targetLevels && state.bonus.retriggerAwardedLevels < 4) {
        state.bonus.retriggerAwardedLevels++;
        state.bonus.pendingRetriggers++;
        renderCollectorBar();
      }
    }

    // Animate Fish Collection with glowing pulses + fly-up tags!
    if (spinRes.collectEvents.length > 0) {
      const fishSet = new Set(spinRes.fish.map((f) => `${f.reel},${f.row}`));
      const wildSet = new Set(spinRes.wilds.map((w) => `${w.reel},${w.row}`));
      const both = new Set([...fishSet, ...wildSet]);
      renderGridCells(spinRes.grid, { winPositions: both, dimOthers: true, inBonus: true });

      const multTag = state.bonus.activeMultiplier > 1 ? ` ×${state.bonus.activeMultiplier}` : '';
      for (let i = 0; i < spinRes.collectEvents.length; i++) {
        sound.playFishCollect(i * 2);
        spinRes.fish.forEach((f, idx) => {
          const cellEl = document.querySelector(`.nc-cell[data-reel="${f.reel}"][data-row="${f.row}"]`);
          if (cellEl) {
            cellEl.classList.remove('is-collect-pulse');
            void cellEl.offsetWidth;
            cellEl.classList.add('is-collect-pulse');
          }
          if (idx < 6) {
            const val = formatShortMoney(bonusBet * (f.moneyMult || 2) * state.bonus.activeMultiplier);
            spawnFlyTag(f.reel, f.row, `+${val}${multTag}`);
          }
        });
        await sleep(420);
      }
    }

    if (spinRes.totalWin > 0) {
      const prev = state.bonus.totalWin;
      const capped = Math.min(maxWinCap, roundMoney(prev + spinRes.totalWin));
      const added = roundMoney(capped - prev);
      state.bonus.totalWin = capped;

      if (spinRes.winTier && added > 0) {
        await showCelebration(spinRes.winTier, added);
      } else if (added > 0) {
        sound.playSmallWin();
        await rollupNumber(prev, capped, 550, (v) => {
          setStatus(`WIN ${fmtMoney(v)}`, `FREE SPINS LEFT ${state.bonus.spinsLeft}`, true);
        });
      }
      setStatus(`WIN ${fmtMoney(state.bonus.totalWin)}`, `FREE SPINS LEFT ${state.bonus.spinsLeft}`, true);
      if (spinRes.lineWins.length) {
        await sleep(450);
      }
    } else {
      await sleep(360);
    }

    // Max win cap ends bonus immediately
    if (state.bonus.totalWin >= maxWinCap) {
      await showScrollModal('MAX WIN REACHED!', fmtMoney(maxWinCap), '5,000× CAP AWARDED');
      break;
    }

    // Retrigger applies AFTER current batch finishes (observed verified rule!)
    if (state.bonus.spinsLeft === 0 && state.bonus.pendingRetriggers > 0) {
      state.bonus.pendingRetriggers--;
      state.bonus.currentLevel = Math.min(4, state.bonus.currentLevel + 1);
      state.bonus.activeMultiplier = getLevelMultiplier(state.bonus.currentLevel);
      state.bonus.spinsLeft = state.bonus.extraPerBatch;
      sound.playRetrigger();
      renderCollectorBar();
      await showScrollModal(
        'CONGRATULATIONS!',
        `EXTRA ${state.bonus.extraPerBatch} FREE SPINS`,
        `WILD COLLECTION IS NOW ×${state.bonus.activeMultiplier}!`
      );
    }
  }

  // 3) Bonus Summary — Credit Net Free Spins Gains (trigger line win was already credited)
  const netBonusExtra = roundMoney(state.bonus.totalWin - triggerResult.totalWin);
  prefs.balance = roundMoney(prefs.balance + netBonusExtra);
  savePrefs();
  syncBetUi(false);
  sound.playRetrigger();

  await showScrollModal(
    'CONGRATULATIONS!',
    `YOU HAVE WON ${fmtMoney(state.bonus.totalWin)}`,
    'TAP ANYWHERE TO RETURN TO BASE GAME'
  );

  recordHistory({
    mode: 'FREE SPINS END',
    bet: bonusBet,
    win: state.bonus.totalWin,
    note: `Lvl ${state.bonus.currentLevel} (${state.bonus.activeMultiplier}×) • ${state.bonus.wildsCollected} Wilds`
  });

  // Reset UI back to base game
  state.inBonus = false;
  sound.setBonusMode(false);
  $('nc-collector-bar').classList.add('hidden');
  $('nc-mod-tray').classList.add('hidden');
  $('nc-bonus-mult-pill').classList.add('hidden');
  $('nc-spin-row').classList.remove('hidden');
  clearWinHighlights();
  setStatus('PLACE YOUR BETS!', '');
}

// Render 4-Column Visual Game Rules & Paytable (Exact IMG_0873 Structure!)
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
      for (let c = 0; c < 5; c++) {
        dots += `<div class="nc-pl-dot ${pl.rows[c] === r ? 'is-on' : ''}"></div>`;
      }
    }
    return `<div class="nc-pl-item">L${pl.id}<div class="nc-pl-grid">${dots}</div></div>`;
  }).join('');

  $('nc-info-body').innerHTML = `
    <p class="nc-rules-lead">All symbols pay from left to right on adjacent reels starting from the leftmost reel.</p>
    <div class="nc-pt-grid-4">${ptCards}</div>

    <div class="nc-pt-special-row">
      <img class="nc-sym-img" src="${SYMBOL_ASSETS.wild}" alt="Captain Wild" />
      <p>This is the <strong>WILD</strong> symbol.<br>It appears on all reels during the <strong>FREE SPINS</strong> round.<br>Substitutes for all symbols except <strong>SCATTER</strong>.</p>
    </div>

    <div class="nc-pt-special-row">
      <img class="nc-sym-img" src="${SYMBOL_ASSETS.scatter}" alt="Bonus Scatter" />
      <p>This is the <strong>SCATTER</strong> symbol.<br>It appears on all reels. Hit 3, 4, or 5 to award 10, 15, or 20 Free Spins.</p>
    </div>

    <div class="nc-rules-h">MONEY SYMBOL</div>
    <p class="nc-rules-p">The Reef Fish paying symbols are also <strong>MONEY</strong> symbols. During Free Spins each fish carries a random value (2× to 5,000× total bet) collected by every visible Captain Wild. In the base game, Fish pay only as standard line matches.</p>

    <div class="nc-rules-h">FREE SPINS &amp; MODIFIERS</div>
    <p class="nc-rules-p">Before Free Spins start, up to 5 hook modifiers can trigger (More Fish, Level 2 Start, +2 Extra Spins, More Hooks &amp; Blasts, More Captains). Every 4th Captain Wild retriggers +10 (+12 with +2 modifier) extra spins at Level 2 (2×), Level 3 (3×), and Level 4 (10×). Max win cap: 5,000× total bet.</p>

    <div class="nc-rules-h">10 PAYLINES</div>
    <div class="nc-paylines-mini">${paylineMini}</div>

    <p class="nc-rules-p" style="margin-top:6px;text-align:center;font-size:10.5px;color:#94a3b8;"><strong>DEMO PROTOTYPE:</strong> Nova Catch uses 100% original artwork, sound, and isolated test balance. Not affiliated with Pragmatic Play or Big Bass Splash.</p>
  `;
}

function renderHistoryModal() {
  const body = $('nc-history-body');
  if (!prefs.history.length) {
    body.innerHTML = `<p class="nc-rules-p" style="text-align:center;padding:24px 0;">No test spins recorded yet.</p>`;
    return;
  }
  body.innerHTML = prefs.history.map((h) => `
    <div class="nc-history-row">
      <div>
        <strong>${h.mode}</strong> <small style="color:#94a3b8;">• ${h.ts}</small>
        <div style="font-size:10.5px;color:#cbd5e1;">Bet ${fmtMoney(h.bet)} • ${h.note || ''}</div>
      </div>
      <span class="${h.win > 0 ? 'is-win' : 'is-loss'} mono">${h.win > 0 ? `+${fmtMoney(h.win)}` : fmtMoney(0)}</span>
    </div>
  `).join('');
}

// Draggable spin button support when SPIN BUTTON LOCK is OFF
function setupDraggableSpin() {
  const btn = $('btn-nc-spin');
  let dragging = false;
  let moved = false;
  let startX = 0, startY = 0, origLeft = 0, origTop = 0;

  btn.addEventListener('pointerdown', (e) => {
    if (prefs.spinLocked || state.inBonus) return;
    dragging = true;
    moved = false;
    const rect = btn.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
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
  $('nc-lock-sub').textContent = prefs.spinLocked ? 'Locked in default thumb zone' : 'Unlocked — drag spin button anywhere';
  const btn = $('btn-nc-spin');
  btn.classList.toggle('is-unlocked', !prefs.spinLocked);
  if (prefs.spinLocked) { btn.style.left = ''; btn.style.top = ''; }
  sound.setEnabled(prefs.soundOn);
  sound.setVolume(prefs.volume);
  syncBetUi(false);
}

function bindEvents() {
  // Intro screen
  $('chk-nc-hide-intro').checked = prefs.hideIntro;
  if (prefs.hideIntro) $('nc-intro').classList.add('hidden');
  $('btn-nc-intro-play').addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    prefs.hideIntro = $('chk-nc-hide-intro').checked;
    savePrefs();
    $('nc-intro').classList.add('hidden');
  });

  // Main spin + fast-stop red square + bet steppers
  $('btn-nc-spin').addEventListener('click', () => {
    if ($('btn-nc-spin').dataset.justDragged === '1') {
      $('btn-nc-spin').dataset.justDragged = '0';
      return;
    }
    if (state.spinning) {
      state.fastStop = true;
      return;
    }
    executeBaseSpin();
  });
  $('btn-nc-bet-dec').addEventListener('click', () => stepTotalBet(-1));
  $('btn-nc-bet-inc').addEventListener('click', () => stepTotalBet(1));
  $('btn-nc-set-bet-dec').addEventListener('click', () => stepTotalBet(-1));
  $('btn-nc-set-bet-inc').addEventListener('click', () => stepTotalBet(1));

  // Skip celebration on tap
  $('nc-celebration').addEventListener('click', () => { state.skipCeleb = true; });

  // Modals open / close (mutually exclusive floating sheets above dock)
  const openOnly = (id) => {
    ['nc-info-modal', 'nc-settings-modal', 'nc-bet-modal', 'nc-history-modal'].forEach((m) => {
      if (m !== id) $(m).classList.add('hidden');
    });
    $(id).classList.remove('hidden');
  };

  $('btn-nc-info').addEventListener('click', () => {
    sound.playClick();
    if (!$('nc-info-modal').classList.contains('hidden')) {
      $('nc-info-modal').classList.add('hidden');
      sound.setDuck(false);
      return;
    }
    sound.setDuck(true);
    renderInfoModal();
    openOnly('nc-info-modal');
  });
  $('btn-nc-menu').addEventListener('click', () => {
    sound.playClick();
    if (!$('nc-settings-modal').classList.contains('hidden')) {
      $('nc-settings-modal').classList.add('hidden');
      sound.setDuck(false);
      return;
    }
    sound.setDuck(true);
    openOnly('nc-settings-modal');
  });
  $('btn-nc-bet-menu').addEventListener('click', () => {
    if (state.spinning || state.inBonus) return;
    sound.playClick();
    if (!$('nc-bet-modal').classList.contains('hidden')) {
      $('nc-bet-modal').classList.add('hidden');
      sound.setDuck(false);
      return;
    }
    sound.setDuck(true);
    openOnly('nc-bet-modal');
  });
  $('btn-nc-home').addEventListener('click', () => {
    sound.playClick();
    $('nc-settings-modal').classList.add('hidden');
    sound.setDuck(false);
    $('nc-intro').classList.remove('hidden');
  });
  $('btn-nc-open-history').addEventListener('click', () => {
    sound.playClick();
    renderHistoryModal();
    openOnly('nc-history-modal');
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
    prefs.cplIndex = COINS_PER_LINE_OPTIONS.length - 1;
    prefs.cvIndex = COIN_VALUE_OPTIONS.length - 1;
    savePrefs(); sound.playBetTick(1); syncBetUi(true); renderGridCells(state.grid);
  });

  // Settings Toggles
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

  // Isolated Test Tools
  $('btn-nc-force-bonus').addEventListener('click', () => {
    $('nc-settings-modal').classList.add('hidden');
    sound.setDuck(false);
    if (!state.spinning && !state.inBonus) executeBaseSpin({ forceScatters: 3 });
  });
  $('btn-nc-reset-bal').addEventListener('click', () => {
    prefs.balance = GAME_META.startingBalance;
    savePrefs();
    sound.playSmallWin();
    syncBetUi(false);
  });

  setupDraggableSpin();
}

// Boot with smooth splash loader + asset preload
async function boot() {
  initScenery();
  state.grid = resolveBaseSpin(getTotalBet()).grid;
  renderGridCells(state.grid, { inBonus: false });
  applyPrefsToUi();
  bindEvents();

  const fill = $('nc-loader-fill');
  const loader = $('nc-loader');
  if (fill) fill.style.width = '38%';
  await preloadAllAssets();
  if (fill) fill.style.width = '86%';
  await new Promise((r) => setTimeout(r, 420));
  if (fill) fill.style.width = '100%';
  await new Promise((r) => setTimeout(r, 260));

  if (!prefs.hideIntro) {
    $('nc-intro').classList.remove('hidden');
  }
  if (loader) {
    loader.classList.add('is-fading');
    setTimeout(() => loader.classList.add('hidden'), 380);
  }
}

boot();
