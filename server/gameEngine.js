import crypto from 'node:crypto';
import { db } from './db.js';

export const ROULETTE_REDS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36
]);

export async function getGameConfig(gameKey) {
  const row = await db.get('SELECT * FROM game_configs WHERE game_key = ?', [gameKey]);
  if (!row) return null;
  return {
    ...row,
    is_enabled: Boolean(row.is_enabled),
    manual_next_result: row.manual_next_result ? JSON.parse(row.manual_next_result) : null,
    custom_params: row.custom_params ? JSON.parse(row.custom_params) : {}
  };
}

export async function consumeManualResult(gameKey) {
  await db.run('UPDATE game_configs SET manual_next_result = NULL, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?', [gameKey]);
}

export function getColorForWingoNumber(num) {
  if (num === 0) return ['red', 'violet'];
  if (num === 5) return ['green', 'violet'];
  if (num % 2 === 1) return ['green'];
  return ['red'];
}

export function periodHashNumber(roundCode = '', variant = '30s') {
  const digest = crypto.createHash('sha256').update(`${roundCode}:${variant}`).digest();
  return digest[0] % 10;
}

export async function resolveColorPredictionResult(activeBets = [], variant = '30s', roundCode = '') {
  const cfg = await getGameConfig('color_prediction');
  const custom = cfg?.custom_params ? { ...cfg.custom_params } : {};
  const periodOverrides = custom.periodOverrides || {};
  const variantOverrides = custom.variantOverrides || {};

  // 1. Exact Period Number override
  if (roundCode && periodOverrides[roundCode] !== undefined && periodOverrides[roundCode] !== null) {
    const num = Number(periodOverrides[roundCode]);
    delete periodOverrides[roundCode];
    custom.periodOverrides = periodOverrides;
    await db.run('UPDATE game_configs SET custom_params = ?, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?', [JSON.stringify(custom), 'color_prediction']);
    return { number: num, colors: getColorForWingoNumber(num), source: 'manual_period' };
  }

  // 2. Per-variant (30s / 1m / 3m / 5m) next-round override
  if (variant && variantOverrides[variant] !== undefined && variantOverrides[variant] !== null) {
    const num = Number(variantOverrides[variant]);
    delete variantOverrides[variant];
    custom.variantOverrides = variantOverrides;
    await db.run('UPDATE game_configs SET custom_params = ?, updated_at = CURRENT_TIMESTAMP WHERE game_key = ?', [JSON.stringify(custom), 'color_prediction']);
    return { number: num, colors: getColorForWingoNumber(num), source: `manual_${variant}` };
  }

  // 3. Global manual_next_result fallback
  if (cfg?.manual_next_result && cfg.manual_next_result.number !== undefined) {
    const num = Number(cfg.manual_next_result.number);
    await consumeManualResult('color_prediction');
    return { number: num, colors: getColorForWingoNumber(num), source: 'manual' };
  }

  const pickByPeriod = (pool) => {
    if (!pool.length) return periodHashNumber(roundCode, variant);
    const seed = crypto.createHash('sha256').update(`${roundCode}:${variant}:${pool.join(',')}`).digest();
    return pool[seed[1] % pool.length];
  };

  let num;
  const overrides = activeBets.map((b) => b.winRateOverride).filter((v) => v !== null && v !== undefined);
  if (activeBets.length > 0 && (overrides.length > 0 || cfg?.algorithm === 'win_rate')) {
    const targetWinRate = overrides.length > 0
      ? overrides.reduce((a, b) => a + b, 0) / overrides.length
      : Number(cfg?.win_rate ?? 45);
    const shouldWin = Math.random() * 100 < targetWinRate;
    const winningNums = [];
    const losingNums = [];
    for (let n = 0; n <= 9; n++) {
      const colors = getColorForWingoNumber(n);
      let liability = 0;
      for (const b of activeBets) {
        liability += calcColorPredictionPayout(b.choice, b.amount, n, colors);
      }
      if (liability > 0) winningNums.push(n);
      else losingNums.push(n);
    }
    const pool = shouldWin && winningNums.length > 0
      ? winningNums
      : !shouldWin && losingNums.length > 0
      ? losingNums
      : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    num = pickByPeriod(pool);
  } else if (cfg?.algorithm === 'least_bet' && activeBets.length > 0) {
    let minLiability = Infinity;
    let candidates = [];
    for (let n = 0; n <= 9; n++) {
      const colors = getColorForWingoNumber(n);
      let liability = 0;
      for (const b of activeBets) {
        liability += calcColorPredictionPayout(b.choice, b.amount, n, colors);
      }
      if (liability < minLiability) {
        minLiability = liability;
        candidates = [n];
      } else if (liability === minLiability) {
        candidates.push(n);
      }
    }
    num = pickByPeriod(candidates);
  } else if (cfg?.algorithm === 'period_hash') {
    num = periodHashNumber(roundCode, variant);
  } else {
    // Distinct per-variant & per-period entropy mixed with random
    const entropy = crypto.createHash('sha256').update(`${roundCode}:${variant}:${Math.random()}`).digest();
    num = entropy[0] % 10;
  }

  return { number: num, colors: getColorForWingoNumber(num), source: 'auto' };
}

export function calcColorPredictionPayout(choice, amount, winningNumber, winningColors) {
  // choice: { betType: 'color' | 'number' | 'size', value: 'red'|'green'|'violet' | 0..9 | 'big'|'small' }
  if (choice.betType === 'number') {
    return Number(choice.value) === winningNumber ? amount * 9 : 0;
  }
  if (choice.betType === 'size') {
    const val = String(choice.value).toLowerCase();
    const isBig = winningNumber >= 5;
    if ((val === 'big' && isBig) || (val === 'small' && !isBig)) return amount * 2;
    return 0;
  }
  if (choice.betType === 'color') {
    const val = String(choice.value).toLowerCase();
    if (!winningColors.includes(val)) return 0;
    if (val === 'violet') return amount * 4.5;
    // Standard Wingo: if violet also hit (0 or 5), red/green pays 1.5x, else 2x
    if (winningColors.includes('violet')) return amount * 1.5;
    return amount * 2;
  }
  return 0;
}

export async function resolveCrashPoint(activeBets = []) {
  const cfg = await getGameConfig('crash');
  if (cfg?.manual_next_result && cfg.manual_next_result.crashPoint !== undefined) {
    const cp = Math.max(1.0, Number(cfg.manual_next_result.crashPoint));
    await consumeManualResult('crash');
    return { crashPoint: Number(cp.toFixed(2)), source: 'manual' };
  }

  const maxMult = Number(cfg?.custom_params?.maxMultiplier || 50);
  const overrides = activeBets.map((b) => b.winRateOverride).filter((v) => v !== null && v !== undefined);
  if (activeBets.length > 0 && (overrides.length > 0 || cfg?.algorithm === 'win_rate')) {
    const targetWinRate = overrides.length > 0
      ? overrides.reduce((a, b) => a + b, 0) / overrides.length
      : Number(cfg?.win_rate ?? 48);
    const shouldWin = Math.random() * 100 < targetWinRate;
    const cp = shouldWin
      ? 1.5 + Math.random() * Math.min(4.0, maxMult - 1.5)
      : 1.0 + Math.random() * 0.35;
    return { crashPoint: Number(cp.toFixed(2)), source: 'auto' };
  }

  const instantCrashPct = Number(cfg?.custom_params?.instantCrashPct ?? 4);
  const houseEdge = Number(cfg?.house_edge ?? 4);

  if (Math.random() * 100 < instantCrashPct) {
    return { crashPoint: 1.0, source: 'auto' };
  }

  const r = Math.random();
  const factor = cfg?.algorithm === 'high_rtp' ? 0.99 : Math.max(0.5, 1 - houseEdge / 100);
  let raw = factor / Math.max(0.0001, 1 - r);
  if (raw < 1.01) raw = 1.01;
  if (raw > maxMult) raw = maxMult;
  return { crashPoint: Number(raw.toFixed(2)), source: 'auto' };
}

export function calcMinesMultiplier(minesCount, revealedSafeCount, houseEdge = 4) {
  if (revealedSafeCount <= 0) return 1;
  let prob = 1;
  for (let i = 0; i < revealedSafeCount; i++) {
    prob *= (25 - minesCount - i) / (25 - i);
  }
  const edgeFactor = Math.max(0.5, 1 - houseEdge / 100);
  const mult = edgeFactor / prob;
  return Number(mult.toFixed(2));
}

export async function shouldMineHit(cfg, user, minesCount, revealedSafeCount) {
  if (cfg?.manual_next_result?.outcome === 'lose') {
    await consumeManualResult('mines');
    return { isMine: true, source: 'manual' };
  }
  if (cfg?.manual_next_result?.outcome === 'win') {
    await consumeManualResult('mines');
    return { isMine: false, source: 'manual' };
  }

  const remainingTiles = 25 - revealedSafeCount;
  const baseProb = minesCount / Math.max(1, remainingTiles);

  // Adjust by user win_rate_override or global win_rate if algorithm is house_edge/win_rate
  const targetWinRate = user?.win_rate_override ?? cfg?.win_rate ?? 46;
  // Bias factor: 50% win_rate = neutral (1.0), lower win_rate increases mine probability
  const bias = Math.max(0.3, Math.min(2.0, 50 / Math.max(10, targetWinRate)));
  const adjustedProb = Math.min(0.95, Math.max(0.02, baseProb * bias));

  return { isMine: Math.random() < adjustedProb, source: 'auto' };
}

export async function resolveDiceRoll(cfg, user, target, direction) {
  const winChance = direction === 'over' ? 100 - target : target;
  const houseEdge = Number(cfg?.house_edge ?? 3);
  const multiplier = Number(((100 - houseEdge) / Math.max(1, winChance)).toFixed(4));

  let roll;
  let source = 'auto';

  if (cfg?.manual_next_result?.roll !== undefined) {
    roll = Math.min(99.99, Math.max(0, Number(cfg.manual_next_result.roll)));
    await consumeManualResult('dice');
    source = 'manual';
  } else if (cfg?.manual_next_result?.outcome === 'win' || cfg?.manual_next_result?.outcome === 'lose') {
    const forceWin = cfg.manual_next_result.outcome === 'win';
    await consumeManualResult('dice');
    source = 'manual';
    if (forceWin) {
      roll = direction === 'over'
        ? target + Math.random() * (99.99 - target)
        : Math.random() * Math.max(0.01, target - 0.01);
    } else {
      roll = direction === 'over'
        ? Math.random() * target
        : target + Math.random() * (99.99 - target);
    }
  } else {
    // Algorithmic roll respecting user win_rate_override or global win_rate
    const effectiveWinRate = user?.win_rate_override;
    if (effectiveWinRate !== null && effectiveWinRate !== undefined) {
      const shouldWin = Math.random() * 100 < effectiveWinRate;
      if (shouldWin) {
        roll = direction === 'over'
          ? target + Math.random() * (99.99 - target)
          : Math.random() * Math.max(0.01, target - 0.01);
      } else {
        roll = direction === 'over'
          ? Math.random() * target
          : target + Math.random() * (99.99 - target);
      }
    } else {
      roll = Math.random() * 100;
    }
  }

  roll = Number(roll.toFixed(2));
  const won = direction === 'over' ? roll > target : roll < target;
  return { roll, won, multiplier, source };
}

export async function resolveSpinWheel(cfg, user) {
  const segments = cfg?.custom_params?.segments || [
    { label: '0x', multiplier: 0, weight: 32, color: '#334155' },
    { label: '0.5x', multiplier: 0.5, weight: 22, color: '#ef4444' },
    { label: '1.5x', multiplier: 1.5, weight: 20, color: '#3b82f6' },
    { label: '2x', multiplier: 2, weight: 14, color: '#10b981' },
    { label: '3x', multiplier: 3, weight: 7, color: '#8b5cf6' },
    { label: '5x', multiplier: 5, weight: 4, color: '#f59e0b' },
    { label: '10x', multiplier: 10, weight: 1, color: '#ec4899' }
  ];

  if (cfg?.manual_next_result?.segmentIndex !== undefined) {
    const idx = Math.max(0, Math.min(segments.length - 1, Number(cfg.manual_next_result.segmentIndex)));
    await consumeManualResult('wheel');
    return { segmentIndex: idx, segment: segments[idx], source: 'manual' };
  }

  // Weight adjustment by win_rate_override if present
  const winOverride = user?.win_rate_override;
  const weights = segments.map((s) => {
    let w = Number(s.weight || 1);
    if (winOverride !== null && winOverride !== undefined) {
      if (s.multiplier >= 1.5) w *= winOverride / 50;
      else w *= (100 - winOverride) / 50;
    }
    return Math.max(0.1, w);
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  let chosen = 0;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      chosen = i;
      break;
    }
  }

  return { segmentIndex: chosen, segment: segments[chosen], source: 'auto' };
}

export function calcRoulettePayout(betType, betValue, amount, winningNumber) {
  if (betType === 'number') {
    return Number(betValue) === winningNumber ? amount * 36 : 0;
  }
  if (winningNumber === 0) return 0; // 0 loses outside bets in European roulette
  const isRed = ROULETTE_REDS.has(winningNumber);
  if (betType === 'color') {
    if (betValue === 'red' && isRed) return amount * 2;
    if (betValue === 'black' && !isRed) return amount * 2;
  }
  if (betType === 'parity') {
    if (betValue === 'even' && winningNumber % 2 === 0) return amount * 2;
    if (betValue === 'odd' && winningNumber % 2 === 1) return amount * 2;
  }
  if (betType === 'range') {
    if (betValue === 'low' && winningNumber >= 1 && winningNumber <= 18) return amount * 2;
    if (betValue === 'high' && winningNumber >= 19 && winningNumber <= 36) return amount * 2;
  }
  if (betType === 'dozen') {
    if (betValue === '1st' && winningNumber >= 1 && winningNumber <= 12) return amount * 3;
    if (betValue === '2nd' && winningNumber >= 13 && winningNumber <= 24) return amount * 3;
    if (betValue === '3rd' && winningNumber >= 25 && winningNumber <= 36) return amount * 3;
  }
  return 0;
}

export async function resolveRouletteNumber(cfg, bets = [], user = null) {
  if (cfg?.manual_next_result?.number !== undefined) {
    const num = Math.max(0, Math.min(36, Number(cfg.manual_next_result.number)));
    await consumeManualResult('roulette');
    return { number: num, source: 'manual' };
  }

  let num;
  if (bets.length > 0 && (user?.win_rate_override != null || cfg?.algorithm === 'win_rate')) {
    const targetWinRate = Number(user?.win_rate_override ?? cfg?.win_rate ?? 45);
    const shouldWin = Math.random() * 100 < targetWinRate;
    const winningNums = [];
    const losingNums = [];
    for (let n = 0; n <= 36; n++) {
      let liability = 0;
      for (const b of bets) {
        liability += calcRoulettePayout(b.betType, b.betValue, b.amount, n);
      }
      if (liability > 0) winningNums.push(n);
      else losingNums.push(n);
    }
    const pool = shouldWin && winningNums.length > 0
      ? winningNums
      : !shouldWin && losingNums.length > 0
      ? losingNums
      : Array.from({ length: 37 }, (_, i) => i);
    num = pool[Math.floor(Math.random() * pool.length)];
  } else if (cfg?.algorithm === 'least_bet' && bets.length > 0) {
    let minLiability = Infinity;
    let candidates = [];
    for (let n = 0; n <= 36; n++) {
      let liability = 0;
      for (const b of bets) {
        liability += calcRoulettePayout(b.betType, b.betValue, b.amount, n);
      }
      if (liability < minLiability) {
        minLiability = liability;
        candidates = [n];
      } else if (liability === minLiability) {
        candidates.push(n);
      }
    }
    num = candidates[Math.floor(Math.random() * candidates.length)];
  } else {
    num = Math.floor(Math.random() * 37);
  }
  return { number: num, source: 'auto' };
}

// ============================================================================
// K3 Lotre (3 Dice)
// ============================================================================
const K3_TOTAL_MULTIPLIERS = {
  3: 207.36, 4: 69.12, 5: 34.56, 6: 20.74, 7: 13.83, 8: 9.88, 9: 8.3, 10: 7.68,
  11: 7.68, 12: 8.3, 13: 9.88, 14: 13.83, 15: 20.74, 16: 34.56, 17: 69.12, 18: 207.36
};

export function calcK3Payout(bet, dice) {
  const sum = dice[0] + dice[1] + dice[2];
  const sorted = [...dice].sort((a, b) => a - b);
  const { betType, value, amount } = bet;
  if (betType === 'total') {
    return Number(value) === sum ? Number((amount * (K3_TOTAL_MULTIPLIERS[sum] || 8)).toFixed(2)) : 0;
  }
  if (betType === 'size') {
    if (value === 'big' && sum >= 11) return Number((amount * 1.92).toFixed(2));
    if (value === 'small' && sum <= 10) return Number((amount * 1.92).toFixed(2));
  }
  if (betType === 'parity') {
    if (value === 'odd' && sum % 2 === 1) return Number((amount * 1.92).toFixed(2));
    if (value === 'even' && sum % 2 === 0) return Number((amount * 1.92).toFixed(2));
  }
  if (betType === '3same') {
    const allSame = dice[0] === dice[1] && dice[1] === dice[2];
    if (value === 'any' && allSame) return Number((amount * 34.56).toFixed(2));
    if (allSame && Number(value) === dice[0]) return Number((amount * 207.36).toFixed(2));
  }
  if (betType === '2same') {
    const v = Number(value);
    const count = dice.filter((d) => d === v).length;
    if (count >= 2) return Number((amount * 13.83).toFixed(2));
  }
  if (betType === 'different') {
    const unique = new Set(dice).size;
    if (value === '3diff' && unique === 3) return Number((amount * 34.56).toFixed(2));
    if (value === 'consecutive' && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1) {
      return Number((amount * 8.64).toFixed(2));
    }
  }
  return 0;
}

export async function resolveK3(cfg, bets = [], user = null) {
  if (cfg?.manual_next_result?.dice && Array.isArray(cfg.manual_next_result.dice)) {
    const dice = cfg.manual_next_result.dice.slice(0, 3).map((d) => Math.max(1, Math.min(6, Number(d))));
    await consumeManualResult('k3');
    return { dice, sum: dice[0] + dice[1] + dice[2], source: 'manual' };
  }
  const roll = () => [
    1 + Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 6)
  ];
  if (bets.length > 0 && (user?.win_rate_override != null || cfg?.algorithm === 'win_rate')) {
    const targetWinRate = Number(user?.win_rate_override ?? cfg?.win_rate ?? 45);
    const shouldWin = Math.random() * 100 < targetWinRate;
    for (let i = 0; i < 40; i++) {
      const d = roll();
      const pay = bets.reduce((s, b) => s + calcK3Payout(b, d), 0);
      if ((shouldWin && pay > 0) || (!shouldWin && pay === 0)) {
        return { dice: d, sum: d[0] + d[1] + d[2], source: 'auto' };
      }
    }
  }
  const d = roll();
  return { dice: d, sum: d[0] + d[1] + d[2], source: 'auto' };
}

// ============================================================================
// 5D Lotre (5 Digits A-E)
// ============================================================================
export function calc5DPayout(bet, digits) {
  const sum = digits.reduce((a, b) => a + b, 0);
  const { pos, betType, value, amount } = bet; // pos: 'A'|'B'|'C'|'D'|'E'|'SUM'
  const idxMap = { A: 0, B: 1, C: 2, D: 3, E: 4 };
  const targetVal = pos === 'SUM' ? sum : digits[idxMap[pos] ?? 0];
  if (betType === 'number') {
    return Number(value) === targetVal ? Number((amount * 9).toFixed(2)) : 0;
  }
  const threshold = pos === 'SUM' ? 23 : 5;
  if (betType === 'size') {
    if (value === 'big' && targetVal >= threshold) return Number((amount * 1.98).toFixed(2));
    if (value === 'small' && targetVal < threshold) return Number((amount * 1.98).toFixed(2));
  }
  if (betType === 'parity') {
    if (value === 'odd' && targetVal % 2 === 1) return Number((amount * 1.98).toFixed(2));
    if (value === 'even' && targetVal % 2 === 0) return Number((amount * 1.98).toFixed(2));
  }
  return 0;
}

export async function resolve5D(cfg, bets = [], user = null) {
  if (cfg?.manual_next_result?.digits && Array.isArray(cfg.manual_next_result.digits)) {
    const digits = cfg.manual_next_result.digits.slice(0, 5).map((d) => Math.max(0, Math.min(9, Number(d))));
    await consumeManualResult('5d');
    return { digits, sum: digits.reduce((a, b) => a + b, 0), source: 'manual' };
  }
  const roll = () => Array.from({ length: 5 }, () => Math.floor(Math.random() * 10));
  if (bets.length > 0 && (user?.win_rate_override != null || cfg?.algorithm === 'win_rate')) {
    const targetWinRate = Number(user?.win_rate_override ?? cfg?.win_rate ?? 45);
    const shouldWin = Math.random() * 100 < targetWinRate;
    for (let i = 0; i < 40; i++) {
      const d = roll();
      const pay = bets.reduce((s, b) => s + calc5DPayout(b, d), 0);
      if ((shouldWin && pay > 0) || (!shouldWin && pay === 0)) {
        return { digits: d, sum: d.reduce((a, b) => a + b, 0), source: 'auto' };
      }
    }
  }
  const d = roll();
  return { digits: d, sum: d.reduce((a, b) => a + b, 0), source: 'auto' };
}

// ============================================================================
// MotoRace (1st, 2nd, 3rd among bikes 1-10)
// ============================================================================
export function calcMotoRacePayout(bet, ranking) {
  // ranking: [first, second, third]
  const posIdx = bet.position === '2nd' ? 1 : bet.position === '3rd' ? 2 : 0;
  const val = ranking[posIdx];
  if (bet.betType === 'number') {
    return Number(bet.value) === val ? Number((bet.amount * 9.8).toFixed(2)) : 0;
  }
  if (bet.betType === 'size') {
    if (bet.value === 'big' && val >= 6) return Number((bet.amount * 2).toFixed(2));
    if (bet.value === 'small' && val <= 5) return Number((bet.amount * 2).toFixed(2));
  }
  if (bet.betType === 'parity') {
    if (bet.value === 'odd' && val % 2 === 1) return Number((bet.amount * 2).toFixed(2));
    if (bet.value === 'even' && val % 2 === 0) return Number((bet.amount * 2).toFixed(2));
  }
  return 0;
}

export function resolveMotoRace(cfg, bets = [], user = null) {
  const shuffleBikes = () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, 3);
  };
  if (bets.length > 0 && (user?.win_rate_override != null || cfg?.algorithm === 'win_rate')) {
    const targetWinRate = Number(user?.win_rate_override ?? cfg?.win_rate ?? 45);
    const shouldWin = Math.random() * 100 < targetWinRate;
    for (let i = 0; i < 40; i++) {
      const r = shuffleBikes();
      const pay = bets.reduce((s, b) => s + calcMotoRacePayout(b, r), 0);
      if ((shouldWin && pay > 0) || (!shouldWin && pay === 0)) {
        return { ranking: r, source: 'auto' };
      }
    }
  }
  return { ranking: shuffleBikes(), source: 'auto' };
}
