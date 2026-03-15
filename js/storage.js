// storage.js — single-key versioned localStorage wrapper
// vanilla ES module, no deps, target: iPad Safari

const KEY = 'jonas-robot-math-v1';

const DEFAULT_STATE = {
  level: 1,
  correctStreak: 0,
  wrongStreak: 0,
  robotsFixedTotal: 0,
  robotsFixedThisRun: 0,    // resets to 0 after rocket launch
  partsOwned: {
    heads:  ['head_round'],   // start with one of each so garage isn't empty
    bodies: ['body_box'],
    arms:   ['arms_tube'],
    legs:   ['legs_stomp'],
  },
  myRobot: {
    head:  'head_round',
    body:  'body_box',
    arms:  'arms_tube',
    legs:  'legs_stomp',
    color: '#4ECDC4',
  },
  lastProblem: null,
  answerMode: 'multiselect',    // 'multiselect' | 'handwrite'
};

// structuredClone is native in Safari 15.4+ (2022) — fine for a 2026 iPad.
// DEFAULT_STATE is plain JSON data, so this is a true deep copy.
function freshDefault() {
  return structuredClone(DEFAULT_STATE);
}

/**
 * Load saved state from localStorage.
 * Returns a deep copy of DEFAULT_STATE if nothing is saved, storage is
 * unavailable, or the stored JSON is corrupt.
 */
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return freshDefault();
    const parsed = JSON.parse(raw);
    // Minimal sanity check — if someone put garbage at our key, bail.
    if (parsed == null || typeof parsed !== 'object') return freshDefault();
    // Shallow-merge over defaults so new top-level keys (added in later
    // versions) get backfilled. Nested objects like partsOwned are taken
    // wholesale from the save — we don't want defaults clobbering earned parts.
    return { ...freshDefault(), ...parsed };
  } catch {
    // Private-browsing quota, SecurityError, SyntaxError — all the same to us.
    return freshDefault();
  }
}

/**
 * Persist state to localStorage. Swallows quota / security errors silently —
 * the game should keep running even if storage is blocked.
 */
export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // QuotaExceededError, disabled storage, etc. — nothing we can do.
  }
}

/**
 * Clear saved data and return a fresh default state.
 */
export function reset() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  return freshDefault();
}

/**
 * Add a part to the owned inventory if not already there.
 * Mutates state in place. Does NOT call save() — caller decides when to persist.
 *
 * @param {object} state
 * @param {'heads'|'bodies'|'arms'|'legs'} category
 * @param {string} partId
 * @returns {boolean} true if newly added, false if already owned
 */
export function addPart(state, category, partId) {
  const owned = state.partsOwned[category];
  if (owned.includes(partId)) return false;
  owned.push(partId);
  return true;
}
