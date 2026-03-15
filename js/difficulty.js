// difficulty.js — adaptive addition engine for a 4.5-year-old
// vanilla ES module, no deps, target: iPad Safari

// subChance: probability a problem is subtraction. 0 until L3 so addition
// gets solid first; ramps to 50/50 by L6.
const LEVELS = [
  { maxSum: 3,  maxOperand: 2,  showDots: true,  subChance: 0    },  // L1: 1+1, 1+2, 2+1
  { maxSum: 5,  maxOperand: 4,  showDots: true,  subChance: 0    },  // L2
  { maxSum: 7,  maxOperand: 5,  showDots: true,  subChance: 0.25 },  // L3: subtraction enters
  { maxSum: 10, maxOperand: 9,  showDots: true,  subChance: 0.35 },  // L4
  { maxSum: 12, maxOperand: 9,  showDots: false, subChance: 0.4  },  // L5: crossing 10!
  { maxSum: 15, maxOperand: 9,  showDots: false, subChance: 0.5  },  // L6
  { maxSum: 20, maxOperand: 10, showDots: false, subChance: 0.5  },  // L7
];

// ---------------------------------------------------------------------------
// internal helpers
// ---------------------------------------------------------------------------

function randInt(min, max) {
  // inclusive on both ends
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle(arr) {
  // Fisher–Yates, mutates in place, returns same array
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function rollOperands(cfg) {
  // Pick a first (1..maxOperand), then b constrained so a+b <= maxSum.
  // Every level config guarantees maxSum > maxOperand, so maxB >= 1 always.
  const a = randInt(1, cfg.maxOperand);
  const maxB = Math.min(cfg.maxOperand, cfg.maxSum - a);
  const b = randInt(1, maxB);
  return { a, b };
}

function pickDistractors(answer) {
  // Want 2 distinct wrong answers near the real one.
  // Start ±2, expand if the pool is too thin (only matters for tiny answers).
  for (let range = 2; range <= 5; range++) {
    const pool = [];
    for (let delta = -range; delta <= range; delta++) {
      const n = answer + delta;
      if (n === answer) continue;  // never the right answer
      if (n < 1) continue;         // never zero or negative
      pool.push(n);
    }
    if (pool.length >= 2) {
      shuffle(pool);
      return pool.slice(0, 2);
    }
  }
  // Unreachable in practice (answer >= 2 always yields 3+ candidates at ±2).
  return [answer + 1, answer + 2];
}

// ---------------------------------------------------------------------------
// public API
// ---------------------------------------------------------------------------

/**
 * Generate one problem for the given level.
 * @param {number} level              1-7, 1-indexed
 * @param {{a:number,b:number,op:string}|null} lastProblem  avoid exact repeat
 * @returns {{a, b, op:'+'|'-', answer, showDots, choices}}
 *
 * Subtraction is an addition problem shown backwards: roll (x, y) with
 * x+y=sum, then present as sum−y=x. Same number pool, same constraints,
 * answer is always ≥1, minuend is always ≤ maxSum. No new edge cases.
 */
export function generateProblem(level, lastProblem) {
  const cfg = LEVELS[level - 1];
  const op = Math.random() < cfg.subChance ? '-' : '+';

  // Roll operands; retry if we land on the exact same (a,b,op) as last time.
  // Cap retries so tiny pools (L1 has only 3 pairs) can't loop forever.
  let a, b, answer;
  for (let tries = 0; tries < 10; tries++) {
    const roll = rollOperands(cfg);
    if (op === '+') {
      a = roll.a; b = roll.b; answer = a + b;
    } else {
      a = roll.a + roll.b; b = roll.b; answer = roll.a;   // a − b = answer
    }
    if (!lastProblem) break;
    if (a !== lastProblem.a || b !== lastProblem.b || op !== lastProblem.op) break;
  }

  const [d1, d2] = pickDistractors(answer);
  const choices = shuffle([answer, d1, d2]);

  return { a, b, op, answer, showDots: cfg.showDots, choices };
}

/**
 * Apply one round's result to the difficulty state.
 * Pure — never mutates input, always returns a fresh object.
 *
 * Rules:
 *   correct   → correctStreak++, wrongStreak=0
 *   incorrect → wrongStreak++,  correctStreak=0
 *   then: 3 correct in a row → level up   (cap 7), reset both streaks
 *         2 wrong   in a row → level down (floor 1), reset both streaks
 *
 * @param {{level:number, correctStreak:number, wrongStreak:number}} state
 * @param {boolean} wasCorrect
 * @returns {{level:number, correctStreak:number, wrongStreak:number}}
 */
export function recordResult(state, wasCorrect) {
  let { level, correctStreak, wrongStreak } = state;

  if (wasCorrect) {
    correctStreak += 1;
    wrongStreak = 0;
  } else {
    wrongStreak += 1;
    correctStreak = 0;
  }

  if (correctStreak >= 3) {
    level = Math.min(7, level + 1);
    correctStreak = 0;
    wrongStreak = 0;
  } else if (wrongStreak >= 2) {
    level = Math.max(1, level - 1);
    correctStreak = 0;
    wrongStreak = 0;
  }

  return { level, correctStreak, wrongStreak };
}

/**
 * Max robot-part rarity a player at this level is allowed to earn.
 * level 1-2 → 1, level 3-4 → 2, level 5+ → 3
 */
export function maxRarityForLevel(level) {
  if (level <= 2) return 1;
  if (level <= 4) return 2;
  return 3;
}
