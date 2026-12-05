// A right wiring for every level, shared by the browser tests and tools/check-levels.mjs. See docs/LEVELS.md.
// SOLUTIONS[L] is the pin each sensor [spike, bar, gap, bug] plugs into, counted from 0 (4 is Combo), or -1 for loose.
// Combo levels give { wire, combo }, where combo is the function's two moves: 0 hop, 1 duck, 2 leap, 3 zap.
export const SOLUTIONS = [
  [0, 1, 2, 3],
  [0, 1, 2, 3],
  [0, 1, 2, 3],
  [0, 1, 2, 3],
  [0, 1, 2, 3],
  [0, 1, 2, 3],
  [2, 3, 0, 1],
  [1, 2, 3, 0],
  [2, 1, 2, 3],
  [2, 1, 2, 3],
  [1, 0, 1, 2],
  [-1, 3, 0, 2],
  { wire: [0, 4, 2, 3], combo: [1, 0] },
  { wire: [4, 1, 2, 3], combo: [0, 1] },
  { wire: [2, 1, 2, 4], combo: [3, 2] },
  { wire: [-1, 4, 1, 0], combo: [1, 2] },
];
/** the wiring of a solution, whichever way it is written */
export const solWire = s => (Array.isArray(s) ? s : s.wire);
/** the combo of a solution, or null */
export const solCombo = s => (Array.isArray(s) ? null : s.combo);
