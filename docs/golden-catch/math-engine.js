// ============================================================================
// Golden Catch — Local Free Play RNG & Slot Math Engine
// Powers the $100,000 Free Play mode (resets on every refresh/re-open).
// Real Play uses 100% server-authoritative Supabase RPC instead.
// ============================================================================

import {
  GAME_META,
  PAYLINES,
  SYMBOLS,
  FISH_MONEY_MULTIPLIERS,
  BONUS_MODIFIERS,
  FREE_SPINS_BY_SCATTERS,
  WIN_TIERS
} from './config.js';

// Uniform float in [0, 1) using Web Crypto API
export function rngFloat() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}

export function rngInt(min, maxInclusive) {
  return min + Math.floor(rngFloat() * (maxInclusive - min + 1));
}

function pickWeighted(entries) {
  const total = entries.reduce((s, e) => s + e.weight, 0);
  let r = rngFloat() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return entries[entries.length - 1];
}

// Prototype symbol weights (independently tuned for realistic test play)
const BASE_WEIGHTS = [
  { id: 'yacht', weight: 7.5 },
  { id: 'rod', weight: 5.5 },
  { id: 'lure', weight: 6.5 },
  { id: 'tackle', weight: 6.5 },
  { id: 'fish', weight: 11.0 },
  { id: 'A', weight: 14.0 },
  { id: 'K', weight: 14.0 },
  { id: 'Q', weight: 12.0 },
  { id: 'J', weight: 11.5 },
  { id: '10', weight: 11.5 }
];

function buildBonusWeights(mods) {
  const hasMoreFish = mods.includes('more_fish');
  const hasMoreWilds = mods.includes('more_wilds');
  return [
    { id: 'yacht', weight: 6.5 },
    { id: 'rod', weight: 5.5 },
    { id: 'lure', weight: 6.5 },
    { id: 'tackle', weight: 6.5 },
    { id: 'fish', weight: hasMoreFish ? 12.0 : 8.5 },
    { id: 'A', weight: 14.0 },
    { id: 'K', weight: 14.0 },
    { id: 'Q', weight: 13.0 },
    { id: 'J', weight: 12.5 },
    { id: '10', weight: 12.5 },
    { id: 'wild', weight: hasMoreWilds ? 1.85 : 1.28 }
  ];
}

export function roundMoney(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function rollFishMultiplier() {
  return pickWeighted(FISH_MONEY_MULTIPLIERS).mult;
}

export function createPlaceholderFishMult() {
  // Visual transient value used only on spinning blurred cells
  const pool = [0.8, 1.2, 1.5, 1.8, 2.0, 2.5, 3.6, 4.2, 5.0, 7.5, 10.0];
  return pool[rngInt(0, pool.length - 1)];
}

export function generateBaseGrid(forceScatters = 0) {
  const grid = Array.from({ length: GAME_META.numReels }, () =>
    Array.from({ length: GAME_META.numRows }, () => {
      const sym = pickWeighted(BASE_WEIGHTS).id;
      return makeCell(sym);
    })
  );

  // Scatter distribution per reel (prototype ~7.8% per reel, max 1 per reel)
  const scatterChancePerReel = 0.078;
  const chosenReels = [];
  if (forceScatters >= 3) {
    const reels = [0, 1, 2, 3, 4];
    while (chosenReels.length < Math.min(5, forceScatters) && reels.length) {
      const idx = rngInt(0, reels.length - 1);
      chosenReels.push(reels.splice(idx, 1)[0]);
    }
  } else {
    for (let c = 0; c < GAME_META.numReels; c++) {
      if (rngFloat() < scatterChancePerReel) chosenReels.push(c);
    }
  }
  for (const c of chosenReels) {
    const r = rngInt(0, GAME_META.numRows - 1);
    grid[c][r] = makeCell('scatter');
  }

  return grid;
}

export function generateBonusGrid(mods = []) {
  const weights = buildBonusWeights(mods);
  const grid = Array.from({ length: GAME_META.numReels }, () =>
    Array.from({ length: GAME_META.numRows }, () => {
      const sym = pickWeighted(weights).id;
      return makeCell(sym);
    })
  );
  return grid;
}

export function makeCell(symbolId, fishMult = null) {
  if (symbolId === 'fish') {
    return {
      symbol: 'fish',
      moneyMult: fishMult !== null ? fishMult : rollFishMultiplier()
    };
  }
  return { symbol: symbolId, moneyMult: null };
}

// Left-to-right adjacent payline evaluation; Wild substitutes for all non-Scatter
export function evaluatePaylines(grid, totalBet) {
  const lineWins = [];
  let totalLineWin = 0;

  for (const line of PAYLINES) {
    const cells = line.rows.map((rowIdx, reelIdx) => grid[reelIdx][rowIdx]);
    const syms = cells.map((c) => c.symbol);

    // Determine best candidate target symbol on this line (highest payout wins)
    let best = null;
    const candidates = Object.keys(SYMBOLS).filter(
      (id) => id !== 'scatter' && id !== 'wild'
    );

    for (const target of candidates) {
      const def = SYMBOLS[target];
      let count = 0;
      for (let i = 0; i < syms.length; i++) {
        if (syms[i] === target || syms[i] === 'wild') count++;
        else break;
      }
      const mult = def.pays[count] || 0;
      if (mult > 0) {
        const payout = roundMoney(totalBet * mult);
        if (!best || payout > best.payout) {
          best = {
            lineId: line.id,
            color: line.color,
            symbol: target,
            count,
            multiplier: mult,
            payout,
            positions: Array.from({ length: count }, (_, idx) => ({ reel: idx, row: line.rows[idx] }))
          };
        }
      }
    }

    // Handle pure Wild line (pays as top symbol Speedboat)
    let pureWildCount = 0;
    for (let i = 0; i < syms.length; i++) {
      if (syms[i] === 'wild') pureWildCount++;
      else break;
    }
    const wildMult = SYMBOLS.yacht.pays[pureWildCount] || 0;
    if (wildMult > 0) {
      const payout = roundMoney(totalBet * wildMult);
      if (!best || payout > best.payout) {
        best = {
          lineId: line.id,
          color: line.color,
          symbol: 'wild',
          count: pureWildCount,
          multiplier: wildMult,
          payout,
          positions: Array.from({ length: pureWildCount }, (_, idx) => ({ reel: idx, row: line.rows[idx] }))
        };
      }
    }

    if (best) {
      lineWins.push(best);
      totalLineWin = roundMoney(totalLineWin + best.payout);
    }
  }

  return { lineWins, totalLineWin };
}

export function countSymbols(grid, symbolId) {
  const positions = [];
  for (let c = 0; c < grid.length; c++) {
    for (let r = 0; r < grid[c].length; r++) {
      if (grid[c][r].symbol === symbolId) {
        positions.push({ reel: c, row: r, cell: grid[c][r] });
      }
    }
  }
  return positions;
}

// Evaluate a full Base Game spin (with optional 2-scatter hook rescue!)
export function resolveBaseSpin(totalBet, opts = {}) {
  const forceScatters = Number(opts.forceScatters || 0);
  const grid = generateBaseGrid(forceScatters);
  let scatterPositions = countSymbols(grid, 'scatter');
  let rescueEvent = null;

  // Optional 2-scatter hook rescue (observed in rules text)
  if (scatterPositions.length === 2 && !forceScatters && rngFloat() < 0.08) {
    const usedReels = new Set(scatterPositions.map((p) => p.reel));
    const available = [0, 1, 2, 3, 4].filter((r) => !usedReels.has(r));
    if (available.length) {
      const reelIdx = available[rngInt(0, available.length - 1)];
      const rowIdx = rngInt(0, GAME_META.numRows - 1);
      grid[reelIdx][rowIdx] = makeCell('scatter');
      scatterPositions = countSymbols(grid, 'scatter');
      rescueEvent = { type: 'hook_scatter', reel: reelIdx, row: rowIdx };
    }
  }

  // IMPORTANT: In base game, Fish Money symbols DO NOT pay their cash tags — only line pays!
  const { lineWins, totalLineWin } = evaluatePaylines(grid, totalBet);
  const maxPayout = roundMoney(totalBet * GAME_META.maxWinMultiplier);
  const finalWin = Math.min(maxPayout, totalLineWin);

  const triggeredBonus = scatterPositions.length >= 3;
  const baseSpins = triggeredBonus ? (FREE_SPINS_BY_SCATTERS[Math.min(5, scatterPositions.length)] || 10) : 0;

  return {
    grid,
    lineWins,
    totalWin: finalWin,
    winTier: getWinTier(finalWin, totalBet),
    scatterPositions,
    triggeredBonus,
    baseSpins,
    rescueEvent
  };
}

// Roll 0–5 pre-bonus modifiers via animated hook drops (guaranteed ≥1 in test force mode)
export function rollBonusModifiers(guaranteeMin = 0) {
  const pool = [...BONUS_MODIFIERS];
  const picks = [];
  const rollAttempts = 5;
  for (let i = 0; i < rollAttempts; i++) {
    const hitChance = i === 0 ? 0.55 : i === 1 ? 0.42 : i === 2 ? 0.28 : i === 3 ? 0.14 : 0.06;
    if (rngFloat() < hitChance && pool.length) {
      const idx = rngInt(0, pool.length - 1);
      picks.push({ hooked: true, modifier: pool.splice(idx, 1)[0] });
    } else {
      picks.push({ hooked: false, modifier: null });
    }
  }
  const activeCount = picks.filter((p) => p.hooked).length;
  if (activeCount < guaranteeMin && pool.length) {
    for (const p of picks) {
      if (!p.hooked && pool.length && picks.filter((x) => x.hooked).length < guaranteeMin) {
        const idx = rngInt(0, pool.length - 1);
        p.hooked = true;
        p.modifier = pool.splice(idx, 1)[0];
      }
    }
  }
  return picks;
}

// Evaluate a Free Spins spin including Fish Money collection & rescue events
export function resolveBonusSpin(totalBet, activeMultiplier, mods = []) {
  const grid = generateBonusGrid(mods);
  const moreTools = mods.includes('more_tools');
  let rescueEvent = null;

  let wilds = countSymbols(grid, 'wild');
  let fish = countSymbols(grid, 'fish');

  // Random in-bonus rescue features from observed rules text
  if (wilds.length > 0 && fish.length === 0 && rngFloat() < (moreTools ? 0.32 : 0.16)) {
    const useBlaster = rngFloat() < 0.35;
    if (useBlaster) {
      // Blaster morphs random non-Wild cells into Fish & high symbols
      const changed = [];
      for (let c = 0; c < GAME_META.numReels; c++) {
        for (let r = 0; r < GAME_META.numRows; r++) {
          if (grid[c][r].symbol !== 'wild' && rngFloat() < 0.42) {
            grid[c][r] = makeCell('fish');
            changed.push({ reel: c, row: r });
          }
        }
      }
      if (changed.length) {
        rescueEvent = { type: 'blaster', label: 'SONIC BLASTER!', positions: changed };
      }
    } else {
      // Dynamite drops 2–4 fish onto random non-Wild cells
      const added = [];
      const targetCount = rngInt(2, 4);
      for (let tries = 0; tries < 18 && added.length < targetCount; tries++) {
        const c = rngInt(0, GAME_META.numReels - 1);
        const r = rngInt(0, GAME_META.numRows - 1);
        if (grid[c][r].symbol !== 'wild' && grid[c][r].symbol !== 'fish') {
          grid[c][r] = makeCell('fish');
          added.push({ reel: c, row: r });
        }
      }
      if (added.length) {
        rescueEvent = { type: 'dynamite', label: 'DEPTH CHARGE!', positions: added };
      }
    }
  } else if (fish.length > 0 && wilds.length === 0 && rngFloat() < (moreTools ? 0.12 : 0.05)) {
    // Hook pulls a Captain Wild onto a random non-fish cell
    const c = rngInt(0, GAME_META.numReels - 1);
    const r = rngInt(0, GAME_META.numRows - 1);
    grid[c][r] = makeCell('wild');
    rescueEvent = { type: 'hook_wild', label: 'CAPTAIN HOOK!', reel: c, row: r };
  }

  wilds = countSymbols(grid, 'wild');
  fish = countSymbols(grid, 'fish');

  const { lineWins, totalLineWin } = evaluatePaylines(grid, totalBet);

  // Fish collection: EACH Wild collects ALL visible Fish × activeMultiplier!
  const fishBaseSum = fish.reduce((s, f) => s + roundMoney(totalBet * (f.cell.moneyMult || 0)), 0);
  const collectEvents = [];
  let totalFishCollect = 0;

  if (wilds.length > 0 && fish.length > 0) {
    for (const w of wilds) {
      const amt = roundMoney(fishBaseSum * activeMultiplier);
      totalFishCollect = roundMoney(totalFishCollect + amt);
      collectEvents.push({
        wildPos: { reel: w.reel, row: w.row },
        fishCount: fish.length,
        baseSum: roundMoney(fishBaseSum),
        multiplier: activeMultiplier,
        collectedAmount: amt
      });
    }
  }

  const totalWin = roundMoney(totalLineWin + totalFishCollect);

  return {
    grid,
    lineWins,
    wilds,
    fish,
    collectEvents,
    totalLineWin,
    totalFishCollect,
    totalWin,
    winTier: getWinTier(totalWin, totalBet),
    rescueEvent
  };
}

export function getWinTier(winAmount, totalBet) {
  if (!totalBet || totalBet <= 0) return null;
  const mult = winAmount / totalBet;
  for (const tier of WIN_TIERS) {
    if (mult >= tier.minMult) return tier;
  }
  return null;
}

export function getLevelMultiplier(level) {
  if (level <= 1) return 1;
  if (level === 2) return 2;
  if (level === 3) return 3;
  return 10;
}
