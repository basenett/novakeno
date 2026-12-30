// ============================================================================
// Nova Catch — Standalone Original Slot Prototype Configuration
// Completely isolated test project (NO Pragmatic Play / Reel Kingdom assets).
// ============================================================================

export const GAME_META = {
  id: 'nova_catch_test',
  title: 'Nova Catch',
  subtitle: 'Original Aquatic Slot Prototype',
  badge: 'TEST / DEMO',
  currencySymbol: '$',
  startingBalance: 100000.0,
  numLines: 10,
  numReels: 5,
  numRows: 3,
  maxWinMultiplier: 5000,
  storageKey: 'novacatch_test_state_v1'
};

// Bet ladder: TOTAL BET = 10 paylines × coinsPerLine × coinValue
export const COINS_PER_LINE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const COIN_VALUE_OPTIONS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1.0, 2.0, 2.5];

// 10 Paylines (Lines 1–3 match directly observed top/mid/bottom rows;
// Lines 4–10 are prototype-defined symmetric 5×3 lines clearly labeled as custom).
export const PAYLINES = [
  { id: 1, rows: [1, 1, 1, 1, 1], color: '#facc15', note: 'Middle row (observed)' },
  { id: 2, rows: [0, 0, 0, 0, 0], color: '#38bdf8', note: 'Top row (observed)' },
  { id: 3, rows: [2, 2, 2, 2, 2], color: '#4ade80', note: 'Bottom row (observed)' },
  { id: 4, rows: [0, 1, 2, 1, 0], color: '#fb7185', note: 'V shape (prototype)' },
  { id: 5, rows: [2, 1, 0, 1, 2], color: '#c084fc', note: 'Inverted V (prototype)' },
  { id: 6, rows: [0, 0, 1, 2, 2], color: '#fb923c', note: 'Step down (prototype)' },
  { id: 7, rows: [2, 2, 1, 0, 0], color: '#2dd4bf', note: 'Step up (prototype)' },
  { id: 8, rows: [1, 2, 2, 2, 1], color: '#f472b6', note: 'Deep U (prototype)' },
  { id: 9, rows: [1, 0, 0, 0, 1], color: '#a3e635', note: 'Arch (prototype)' },
  { id: 10, rows: [1, 0, 1, 2, 1], color: '#60a5fa', note: 'Wave (prototype)' }
];

// Paytable expressed as TOTAL BET multipliers (matching observed $5.00 paytable ÷ $5.00)
export const SYMBOLS = {
  yacht: {
    id: 'yacht',
    name: 'Speedboat',
    tier: 'high',
    pays: { 5: 200, 4: 20, 3: 5, 2: 0.5 }
  },
  rod: {
    id: 'rod',
    name: 'Casting Rod',
    tier: 'high',
    pays: { 5: 100, 4: 15, 3: 3 }
  },
  lure: {
    id: 'lure',
    name: 'Reef Dragonfly',
    tier: 'mid',
    pays: { 5: 50, 4: 10, 3: 2 }
  },
  tackle: {
    id: 'tackle',
    name: 'Tackle Crate',
    tier: 'mid',
    pays: { 5: 50, 4: 10, 3: 2 }
  },
  fish: {
    id: 'fish',
    name: 'Reef Fish',
    tier: 'money',
    pays: { 5: 20, 4: 5, 3: 1 }
  },
  A: {
    id: 'A',
    name: 'Ace',
    tier: 'low',
    pays: { 5: 10, 4: 2.5, 3: 0.2 }
  },
  K: {
    id: 'K',
    name: 'King',
    tier: 'low',
    pays: { 5: 10, 4: 2.5, 3: 0.2 }
  },
  Q: {
    id: 'Q',
    name: 'Queen',
    tier: 'low',
    pays: { 5: 5, 4: 1, 3: 0.2 }
  },
  J: {
    id: 'J',
    name: 'Jack',
    tier: 'low',
    pays: { 5: 5, 4: 1, 3: 0.2 }
  },
  '10': {
    id: '10',
    name: 'Ten',
    tier: 'low',
    pays: { 5: 5, 4: 1, 3: 0.2 }
  },
  scatter: {
    id: 'scatter',
    name: 'Bonus Bass',
    tier: 'scatter',
    pays: {}
  },
  wild: {
    id: 'wild',
    name: 'Captain Wild',
    tier: 'wild',
    pays: {}
  }
};

export const REGULAR_PAY_ORDER = ['yacht', 'rod', 'lure', 'tackle', 'fish', 'A', 'K', 'Q', 'J', '10'];

// Fish Money symbol possible multipliers (prototype weights — NOT official RNG!)
export const FISH_MONEY_MULTIPLIERS = [
  { mult: 2, weight: 58 },
  { mult: 5, weight: 28 },
  { mult: 10, weight: 9 },
  { mult: 15, weight: 3 },
  { mult: 20, weight: 1.4 },
  { mult: 25, weight: 0.4 },
  { mult: 50, weight: 0.14 },
  { mult: 100, weight: 0.04 },
  { mult: 200, weight: 0.012 },
  { mult: 500, weight: 0.005 },
  { mult: 1666, weight: 0.0015 },
  { mult: 2500, weight: 0.001 },
  { mult: 5000, weight: 0.0005 }
];

// Bonus modifier catalog matching observed 5-slot tray
export const BONUS_MODIFIERS = [
  { id: 'more_fish', label: 'MORE FISH', short: 'FISH', desc: 'Adds extra Reef Fish symbols onto the bonus reels.' },
  { id: 'start_lvl2', label: 'START LEVEL 2', short: 'LVL 2', desc: 'Begins Free Spins at Level 2 (2× multiplier ready).' },
  { id: 'extra_spins', label: 'EXTRA FREE SPINS', short: '+2', desc: 'Adds +2 Free Spins initially and +2 on every retrigger.' },
  { id: 'more_tools', label: 'MORE HOOKS & BLASTS', short: 'TOOLS', desc: 'Boosts chance of Dynamite, Hook & Blaster rescue features.' },
  { id: 'more_wilds', label: 'MORE CAPTAINS', short: 'WILD', desc: 'Adds extra Captain Wild symbols onto the bonus reels.' }
];

export const FREE_SPINS_BY_SCATTERS = { 3: 10, 4: 15, 5: 20 };

// Win celebration tiers (prototype thresholds informed by observed 24×, 34×, 64× wins)
export const WIN_TIERS = [
  { id: 'epic', label: 'EPIC WIN!', minMult: 50, durationMs: 4200 },
  { id: 'mega', label: 'MEGA WIN!', minMult: 30, durationMs: 3200 },
  { id: 'big', label: 'BIG WIN!', minMult: 20, durationMs: 2400 }
];
