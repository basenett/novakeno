// ============================================================================
// Golden Catch — Dual-Mode Fishing Slot Configuration (Real Play & Free Play)
// 100% original artwork, sound & dual engine:
//   - Real Play: server-authoritative Supabase wallet RPC
//   - Free Play: $100,000.00 balance, resets to $100,000.00 on every refresh
// ============================================================================

export const GAME_META = {
  id: 'golden_catch',
  title: 'Golden Catch',
  currencySymbol: '$',
  defaultIqdPer100Usd: 168000,    // 168,000 IQD = $100 USD ($1 = 1,680 IQD)
  freePlayStartingBalance: 100000, // Always resets to $100,000.00 on every refresh!
  bonusBuyMultiplier: 100,         // 100× Total Bet ($0.10 -> $10.00, $1.00 -> $100.00)
  numLines: 10,
  numReels: 5,
  numRows: 3,
  maxWinMultiplier: 5000,
  prefsKey: 'goldencatch_ui_prefs_v1' // UI prefs only (sound, volume, speed, bet idx) — NEVER balance!
};

// Bet ladder: TOTAL BET = 10 paylines × coinsPerLine × coinValue
export const COINS_PER_LINE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const COIN_VALUE_OPTIONS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1.0, 2.0, 2.5];

// 3 Spin Speed Modes applied consistently across BOTH Base Game, Nudges & Free Spins
export const SPEED_MODES = {
  normal: {
    id: 'normal',
    label: 'NORMAL',
    short: '1×',
    reelTick: 62,
    spinTicks: 9,
    stopGap: 245,
    stopGapLast: 310,
    anticipationGap: 560,
    nudgePauseMs: 560,
    nudgeSpinTicks: 6,
    rollupMs: 780,
    bonusLinePause: 500,
    bonusEmptyPause: 390,
    collectPulseMs: 560,
    hookDropMs: 480,
    modBannerMs: 1050,
    celebScale: 1.0,
    scatterWaitMs: 720,
    modRollPauseMs: 300
  },
  fast: {
    id: 'fast',
    label: 'FAST',
    short: '2×',
    reelTick: 42,
    spinTicks: 4,
    stopGap: 92,
    stopGapLast: 120,
    anticipationGap: 250,
    nudgePauseMs: 290,
    nudgeSpinTicks: 3,
    rollupMs: 380,
    bonusLinePause: 230,
    bonusEmptyPause: 185,
    collectPulseMs: 300,
    hookDropMs: 270,
    modBannerMs: 580,
    celebScale: 0.62,
    scatterWaitMs: 360,
    modRollPauseMs: 150
  },
  super: {
    id: 'super',
    label: 'SUPER FAST',
    short: '3×',
    reelTick: 24,
    spinTicks: 1,
    stopGap: 26,
    stopGapLast: 34,
    anticipationGap: 72,
    nudgePauseMs: 150,
    nudgeSpinTicks: 1,
    rollupMs: 170,
    bonusLinePause: 95,
    bonusEmptyPause: 75,
    collectPulseMs: 150,
    hookDropMs: 160,
    modBannerMs: 340,
    celebScale: 0.38,
    scatterWaitMs: 165,
    modRollPauseMs: 75
  }
};

export const SPEED_ORDER = ['normal', 'fast', 'super'];

// 10 Fixed Paylines (left to right)
export const PAYLINES = [
  { id: 1, rows: [1, 1, 1, 1, 1], color: '#facc15' },
  { id: 2, rows: [0, 0, 0, 0, 0], color: '#38bdf8' },
  { id: 3, rows: [2, 2, 2, 2, 2], color: '#4ade80' },
  { id: 4, rows: [0, 1, 2, 1, 0], color: '#fb7185' },
  { id: 5, rows: [2, 1, 0, 1, 2], color: '#c084fc' },
  { id: 6, rows: [0, 0, 1, 2, 2], color: '#fb923c' },
  { id: 7, rows: [2, 2, 1, 0, 0], color: '#2dd4bf' },
  { id: 8, rows: [1, 2, 2, 2, 1], color: '#f472b6' },
  { id: 9, rows: [1, 0, 0, 0, 1], color: '#a3e635' },
  { id: 10, rows: [1, 0, 1, 2, 1], color: '#60a5fa' }
];

// Money Fish multiplier table (used by Free Play local math engine; Real Play runs server-side)
export const FISH_MONEY_MULTIPLIERS = [
  { mult: 2,    weight: 54.0 },
  { mult: 5,    weight: 27.0 },
  { mult: 10,   weight: 11.0 },
  { mult: 15,   weight: 4.2 },
  { mult: 20,   weight: 2.2 },
  { mult: 25,   weight: 0.9 },
  { mult: 50,   weight: 0.4 },
  { mult: 100,  weight: 0.12 },
  { mult: 200,  weight: 0.03 },
  { mult: 500,  weight: 0.01 },
  { mult: 1666, weight: 0.002 },
  { mult: 2500, weight: 0.001 },
  { mult: 5000, weight: 0.0005 }
];

// Paytable expressed as exact TOTAL BET multipliers
export const SYMBOLS = {
  yacht:  { id: 'yacht',  name: 'Monster Truck',  tier: 'high',    pays: { 5: 200, 4: 20, 3: 5, 2: 0.5 } },
  rod:    { id: 'rod',    name: 'Casting Rod',    tier: 'high',    pays: { 5: 100, 4: 15, 3: 3 } },
  lure:   { id: 'lure',   name: 'Reef Dragonfly', tier: 'mid',     pays: { 5: 50, 4: 10, 3: 2 } },
  tackle: { id: 'tackle', name: 'Tackle Crate',   tier: 'mid',     pays: { 5: 50, 4: 10, 3: 2 } },
  fish:   { id: 'fish',   name: 'Reef Fish',      tier: 'money',   pays: { 5: 20, 4: 5, 3: 1 } },
  A:      { id: 'A',      name: 'Ace',            tier: 'low',     pays: { 5: 10, 4: 2.5, 3: 0.2 } },
  K:      { id: 'K',      name: 'King',           tier: 'low',     pays: { 5: 10, 4: 2.5, 3: 0.2 } },
  Q:      { id: 'Q',      name: 'Queen',          tier: 'low',     pays: { 5: 5, 4: 1, 3: 0.2 } },
  J:      { id: 'J',      name: 'Jack',           tier: 'low',     pays: { 5: 5, 4: 1, 3: 0.2 } },
  '10':   { id: '10',     name: 'Ten',            tier: 'low',     pays: { 5: 5, 4: 1, 3: 0.2 } },
  scatter:{ id: 'scatter',name: 'Bonus Bass',     tier: 'scatter', pays: {} },
  wild:   { id: 'wild',   name: 'Captain Wild',   tier: 'wild',    pays: {} }
};

export const REGULAR_PAY_ORDER = ['yacht', 'rod', 'lure', 'tackle', 'fish', 'A', 'K', 'Q', 'J', '10'];

export const BONUS_MODIFIERS = [
  { id: 'more_fish',   label: 'MORE FISH',          short: 'FISH',  desc: 'More Money Fish symbols appear during Free Spins.' },
  { id: 'start_lvl2',  label: 'START LEVEL 2',      short: 'LVL 2', desc: 'Begins Free Spins at Level 2 (2× multiplier ready).' },
  { id: 'extra_spins', label: 'EXTRA FREE SPINS',   short: '+2',    desc: 'Adds +2 Free Spins at start and +2 on every retrigger.' },
  { id: 'more_tools',  label: 'MORE HOOKS & BLASTS',short: 'TOOLS', desc: 'Higher chance of Depth Charge, Hook & Blaster rescues.' },
  { id: 'more_wilds',  label: 'MORE CAPTAINS',      short: 'WILD',  desc: 'More Captain Wild symbols appear on bonus reels.' }
];

export const FREE_SPINS_BY_SCATTERS = { 3: 10, 4: 15, 5: 20 };

export const WIN_TIERS = [
  { id: 'epic', label: 'EPIC WIN!', minMult: 50, durationMs: 4000 },
  { id: 'mega', label: 'MEGA WIN!', minMult: 30, durationMs: 3000 },
  { id: 'big',  label: 'BIG WIN!',  minMult: 20, durationMs: 2200 }
];
