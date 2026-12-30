// ============================================================================
// Nova Catch — 100% Original Illustrated Raster Symbols & Brand Emblem
// Custom cohesive artwork generated exclusively for Nova Catch.
// (NO Pragmatic Play / Reel Kingdom / Big Bass Splash assets.)
// ============================================================================

export const ASSET_BASE = './assets';

export const SYMBOL_ASSETS = {
  logo: `${ASSET_BASE}/logo.png`,
  bg: `${ASSET_BASE}/bg.jpg`,
  intro: `${ASSET_BASE}/intro.jpg`,
  yacht: `${ASSET_BASE}/sym_truck.png`,
  rod: `${ASSET_BASE}/sym_rod.png`,
  lure: `${ASSET_BASE}/sym_dragonfly.png`,
  tackle: `${ASSET_BASE}/sym_tackle.png`,
  fish_gold: `${ASSET_BASE}/sym_fish_gold.png`,
  fish_bass: `${ASSET_BASE}/sym_fish_bass.png`,
  fish_perch: `${ASSET_BASE}/sym_fish_perch.png`,
  fish_reef: `${ASSET_BASE}/sym_fish_reef.png`,
  fish_minnow: `${ASSET_BASE}/sym_fish_minnow.png`,
  fish_school: `${ASSET_BASE}/sym_fish_school.png`,
  A: `${ASSET_BASE}/sym_a.png`,
  K: `${ASSET_BASE}/sym_k.png`,
  Q: `${ASSET_BASE}/sym_q.png`,
  J: `${ASSET_BASE}/sym_j.png`,
  '10': `${ASSET_BASE}/sym_10.png`,
  wild: `${ASSET_BASE}/sym_wild.png`,
  scatter: `${ASSET_BASE}/sym_scatter.png`,
  hook: `${ASSET_BASE}/icon_hook.png`,
  coin: `${ASSET_BASE}/icon_coin.png`
};

export function getFishSprite(mult = 2) {
  const m = Number(mult || 2);
  if (m >= 50) return SYMBOL_ASSETS.fish_gold;
  if (m >= 20) return SYMBOL_ASSETS.fish_bass;
  if (m >= 10) return SYMBOL_ASSETS.fish_perch;
  if (m >= 5) return SYMBOL_ASSETS.fish_reef;
  return SYMBOL_ASSETS.fish_minnow;
}

export function getFishTierClass(mult = 2) {
  const m = Number(mult || 2);
  if (m >= 50) return 'is-fish-gold';
  if (m >= 15) return 'is-fish-epic';
  if (m >= 10) return 'is-fish-med';
  return 'is-fish-std';
}

export function renderLogoSvg() {
  return `<img class="nc-logo-img" src="${SYMBOL_ASSETS.logo}" alt="Nova Catch" draggable="false" />`;
}

export function renderSpinCenterGlyph(isSpinning = false) {
  if (isSpinning) {
    return `<span class="nc-spin-stop-sq" aria-hidden="true"></span>`;
  }
  return `<span class="nc-spin-emblem" aria-hidden="true">
    <svg viewBox="0 0 36 36" width="24" height="24" fill="none">
      <circle cx="18" cy="18" r="16" fill="url(#ncEmbBg)" stroke="#fde047" stroke-width="2"/>
      <defs>
        <radialGradient id="ncEmbBg" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#082f49"/>
        </radialGradient>
      </defs>
      <path d="M9 19c4-7 12-8 17-2-5 6-13 7-17 2z" fill="#fde047" stroke="#78350f" stroke-width="1.4"/>
      <path d="M9 19l-4-4.5v9L9 19z" fill="#f59e0b" stroke="#78350f" stroke-width="1.1"/>
      <circle cx="20.5" cy="17.2" r="1.4" fill="#0f172a"/>
    </svg>
  </span>`;
}

export function renderSymbolSvg(symbolId, opts = {}) {
  const moneyMult = opts.moneyMult != null ? Number(opts.moneyMult) : null;
  const currency = opts.currency || '$';
  const totalBet = Number(opts.totalBet || 1);
  const inBonus = Boolean(opts.inBonus);
  const isPaytable = Boolean(opts.paytable);

  if (symbolId === 'fish') {
    if (isPaytable) {
      return `<div class="nc-sym nc-sym-framed-none"><img class="nc-sym-img" src="${SYMBOL_ASSETS.fish_school}" alt="Reef Fish" draggable="false" /></div>`;
    }
    const mult = moneyMult || 2;
    const sprite = getFishSprite(mult);
    const tierCls = getFishTierClass(mult);
    const showMoney = inBonus && moneyMult != null;
    const valText = formatShortMoney(totalBet * mult, currency);
    return `<div class="nc-sym nc-sym-fish-tile ${tierCls}">
      <div class="nc-fish-rays" aria-hidden="true"></div>
      <img class="nc-sym-img nc-fish-art" src="${sprite}" alt="Reef Fish" draggable="false" />
      ${showMoney ? `<div class="nc-fish-value">${valText}</div>` : ''}
    </div>`;
  }

  if (symbolId === 'yacht') {
    return `<div class="nc-sym nc-sym-truck">
      <img class="nc-sym-img" src="${SYMBOL_ASSETS.yacht}" alt="Monster Truck" draggable="false" />
    </div>`;
  }

  if (symbolId === 'wild') {
    return `<div class="nc-sym nc-sym-wild">
      <img class="nc-sym-img" src="${SYMBOL_ASSETS.wild}" alt="Captain Wild" draggable="false" />
    </div>`;
  }

  if (symbolId === 'scatter') {
    return `<div class="nc-sym nc-sym-scatter">
      <img class="nc-sym-img" src="${SYMBOL_ASSETS.scatter}" alt="Bonus Scatter" draggable="false" />
    </div>`;
  }

  const src = SYMBOL_ASSETS[symbolId] || SYMBOL_ASSETS['10'];
  const isCard = ['A', 'K', 'Q', 'J', '10'].includes(symbolId);
  return `<div class="nc-sym ${isCard ? 'nc-sym-card' : 'nc-sym-item'}">
    <img class="nc-sym-img" src="${src}" alt="${symbolId}" draggable="false" />
  </div>`;
}

export function formatShortMoney(val, currency = '$') {
  const n = Number(val || 0);
  if (n >= 10000) return `${currency}${Math.round(n).toLocaleString('en-US')}`;
  if (n >= 1000) return `${currency}${Math.round(n).toLocaleString('en-US')}`;
  return `${currency}${n.toFixed(2)}`;
}

export function preloadAllAssets() {
  const urls = Object.values(SYMBOL_ASSETS);
  return Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = url;
        })
    )
  );
}
