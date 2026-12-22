import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_GAME_CONFIG,
  calculateAllRtps,
  validateBetPlacement,
  settleRoundPayouts,
  countCombinations
} from '../docs/keno-config.js';

test('RTP per pick count (1..10) is printed and strictly within 74%-76%, with 1 pick 1 hit = 3.0x', () => {
  assert.equal(DEFAULT_GAME_CONFIG.payoutTable[1][1], 3);
  const rtps = calculateAllRtps(DEFAULT_GAME_CONFIG.payoutTable);
  console.log('\n=== NovaKeno Exact RTP per Pick Count ===');
  for (let n = 1; n <= 10; n++) {
    const pct = rtps[n] * 100;
    console.log(`  ${String(n).padStart(2, ' ')} pick(s): ${pct.toFixed(4)}%   table=${JSON.stringify(DEFAULT_GAME_CONFIG.payoutTable[n])}`);
    assert.ok(pct >= 74.0 && pct <= 76.0, `Pick ${n} RTP ${pct.toFixed(4)}% outside 74%-76%`);
  }
  assert.ok(Math.abs(rtps[1] * 100 - 75.0) < 0.0001);
});

test('System/group combinations count matches C(n,k)', () => {
  assert.equal(countCombinations(5, 3), 10);
  assert.equal(countCombinations(4, 2), 6);
  assert.equal(countCombinations(10, 10), 1);
});

test('Bet validation limits: 10x50k allowed & 11th rejected; 100x5k allowed & 101st rejected', () => {
  const cfg = DEFAULT_GAME_CONFIG;

  // Slip below min / above max
  assert.equal(validateBetPlacement(cfg, { drafts: [{ selectedNumbers: [1], stake: 500 }], balance: 100000 }).code, 'MIN_STAKE');
  assert.equal(validateBetPlacement(cfg, { drafts: [{ selectedNumbers: [1], stake: 60000 }], balance: 100000 }).code, 'MAX_STAKE');

  // Insufficient balance
  assert.equal(validateBetPlacement(cfg, { drafts: [{ selectedNumbers: [1], stake: 50000 }], balance: 10000 }).code, 'INSUFFICIENT_BALANCE');

  // 10 x 50,000 = 500,000 allowed; 11th rejected
  const ten = Array.from({ length: 10 }, () => ({ selectedNumbers: [1, 2], stake: 50000 }));
  assert.equal(validateBetPlacement(cfg, { drafts: ten, existingRoundBetsCount: 0, existingRoundStake: 0, balance: 1000000 }).ok, true);

  const eleventh = validateBetPlacement(cfg, {
    drafts: [{ selectedNumbers: [1, 2], stake: 50000 }],
    existingRoundBetsCount: 10,
    existingRoundStake: 500000,
    balance: 1000000
  });
  assert.equal(eleventh.ok, false);
  assert.equal(eleventh.code, 'MAX_STAKE_PER_ROUND');
  assert.equal(eleventh.remainingStake, 0);

  // 100 x 5,000 = 500,000 allowed; 101st rejected
  const hundred = Array.from({ length: 100 }, () => ({ selectedNumbers: [1], stake: 5000 }));
  assert.equal(validateBetPlacement(cfg, { drafts: hundred, existingRoundBetsCount: 0, existingRoundStake: 0, balance: 1000000 }).ok, true);

  const oneOhFirst = validateBetPlacement(cfg, {
    drafts: [{ selectedNumbers: [1], stake: 5000 }],
    existingRoundBetsCount: 100,
    existingRoundStake: 500000,
    balance: 1000000
  });
  assert.equal(oneOhFirst.ok, false);
  assert.equal(oneOhFirst.code, 'MAX_SETS_PER_ROUND');
  assert.equal(oneOhFirst.remainingSets, 0);

  // Remaining allowance check (350,000 already bet -> 150,000 left)
  const partial = validateBetPlacement(cfg, {
    drafts: [{ selectedNumbers: [1], stake: 50000 }],
    existingRoundBetsCount: 97,
    existingRoundStake: 350000,
    balance: 1000000
  });
  assert.equal(partial.ok, true);
  assert.equal(partial.remainingStake, 100000);
  assert.equal(partial.remainingSets, 2);
});

test('Settlement (a): one user 10 x 50,000 all hit 6/6 (1550x) -> capped at 10,000,000 IQD', () => {
  const cfg = DEFAULT_GAME_CONFIG;
  const drawn = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const tickets = Array.from({ length: 10 }, (_, i) => ({
    id: `t_${i}`,
    userId: 'user_a',
    selectedNumbers: [1, 2, 3, 4, 5, 6],
    betType: 'SYSTEM',
    stake: 50000
  }));
  const res = settleRoundPayouts(cfg, tickets, drawn, 1.0);
  assert.ok(res.summary.totalRaw > 10000000);
  assert.ok(res.summary.totalFinal <= cfg.maxPayoutPerUserPerRound);
  assert.ok(res.summary.totalFinal >= cfg.maxPayoutPerUserPerRound - 10);
  for (const item of res.items) {
    assert.ok(item.reductionPercent > 0);
  }
});

test('Settlement (b): two users with 8M and 6M raw wins -> scaled proportionally to ~5.71M and ~4.29M, total <= 10M', () => {
  const cfg = {
    ...DEFAULT_GAME_CONFIG,
    // Pick 4 hit 4 = 140x, so stake 57143 gives ~8M and stake 42857 gives ~6M;
    // use custom payoutTable 1: {1: 160} so 50,000 * 160 = 8,000,000 and 37,500 * 160 = 6,000,000 EXACTLY!
    payoutTable: {
      ...DEFAULT_GAME_CONFIG.payoutTable,
      1: { 1: 160 }
    }
  };
  const drawn = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const tickets = [
    { id: 'u1', userId: 'alice', selectedNumbers: [1], betType: 'SYSTEM', stake: 50000 }, // 8,000,000 raw
    { id: 'u2', userId: 'bob', selectedNumbers: [2], betType: 'SYSTEM', stake: 37500 }    // 6,000,000 raw
  ];
  const res = settleRoundPayouts(cfg, tickets, drawn, 1.0);
  const alice = res.items.find((x) => x.userId === 'alice');
  const bob = res.items.find((x) => x.userId === 'bob');

  assert.equal(alice.rawPayout, 8000000);
  assert.equal(bob.rawPayout, 6000000);
  assert.equal(alice.finalPayout, Math.floor((8000000 * 10000000) / 14000000)); // 5,714,285
  assert.equal(bob.finalPayout, Math.floor((6000000 * 10000000) / 14000000));   // 4,285,714
  assert.ok(alice.finalPayout + bob.finalPayout <= 10000000);
  assert.equal(alice.finalPayout + bob.finalPayout, 9999999);
  assert.ok(Math.abs(alice.finalPayout / 1e6 - 5.71) < 0.01);
  assert.ok(Math.abs(bob.finalPayout / 1e6 - 4.29) < 0.01);
  assert.equal(res.summary.roundCapApplied, true);
  console.log(`\n=== Proportional Cap Test ===`);
  console.log(`  Alice: raw=${alice.rawPayout.toLocaleString()} -> paid=${alice.finalPayout.toLocaleString()} (-${alice.reductionPercent}%)`);
  console.log(`  Bob:   raw=${bob.rawPayout.toLocaleString()} -> paid=${bob.finalPayout.toLocaleString()} (-${bob.reductionPercent}%)`);
  console.log(`  Total: ${(alice.finalPayout + bob.finalPayout).toLocaleString()} IQD`);
});
